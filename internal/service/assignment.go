package service

import (
	"careerapp/internal/db"
	"errors"
	"fmt"
)

type AssignmentSummary struct {
	Assigned   int `json:"assigned"`
	Unassigned int `json:"unassigned"`
	RankSum    int `json:"rankSum"`
}

type preference struct {
	participant string
	workshop    string
	rank        int
}

type edge struct{ to, reverse, capacity, cost int }
type assignmentGraph [][]edge

func (g assignmentGraph) link(from, to, capacity, cost int) int {
	index := len(g[from])
	g[from] = append(g[from], edge{to, len(g[to]), capacity, cost})
	g[to] = append(g[to], edge{from, index, 0, -cost})
	return index
}

func (g assignmentGraph) augment(source, sink int) bool {
	const infinity = int(^uint(0) >> 1)
	dist := make([]int, len(g))
	parent := make([]int, len(g))
	via := make([]int, len(g))
	queued := make([]bool, len(g))
	for i := range dist {
		dist[i] = infinity
	}
	dist[source] = 0
	queue := []int{source}
	queued[source] = true
	for len(queue) > 0 {
		u := queue[0]
		queue = queue[1:]
		queued[u] = false
		for i, e := range g[u] {
			if e.capacity == 0 || dist[u]+e.cost >= dist[e.to] {
				continue
			}
			dist[e.to], parent[e.to], via[e.to] = dist[u]+e.cost, u, i
			if !queued[e.to] {
				queue = append(queue, e.to)
				queued[e.to] = true
			}
		}
	}
	if dist[sink] == infinity {
		return false
	}
	for v := sink; v != source; v = parent[v] {
		u := parent[v]
		e := &g[u][via[v]]
		e.capacity--
		g[v][e.reverse].capacity++
	}
	return true
}

// Min-cost maximum flow: each augment adds one participant, and reverse edges
// let a prior assignment move when that gives a larger or better matching.
func match(participants, workshops db.Result, choices []preference) []preference {
	personNode := make(map[string]int, len(participants.Rows))
	classNode := make(map[string]int, len(workshops.Rows))
	sink := 1 + len(participants.Rows) + len(workshops.Rows)
	graph := make(assignmentGraph, sink+1)
	for i, row := range participants.Rows {
		node := 1 + i
		personNode[as(row["id"])] = node
		graph.link(0, node, 1, 0)
	}
	for i, row := range workshops.Rows {
		node := 1 + len(participants.Rows) + i
		classNode[as(row["id"])] = node
		capacity := len(participants.Rows)
		if as(row["event_format"]) == "offline" {
			capacity = intval(row["max_participants"])
		}
		graph.link(node, sink, capacity, 0)
	}

	type candidate struct {
		preference
		from, index int
	}
	var candidates []candidate
	for _, p := range choices {
		from, to := personNode[p.participant], classNode[p.workshop]
		if from == 0 || to == 0 {
			continue
		}
		index := graph.link(from, to, 1, p.rank)
		candidates = append(candidates, candidate{p, from, index})
	}
	for graph.augment(0, sink) {
	}
	selected := make([]preference, 0, len(participants.Rows))
	for _, c := range candidates {
		if graph[c.from][c.index].capacity == 0 {
			selected = append(selected, c.preference)
		}
	}
	return selected
}

func (s *Service) Assign() (AssignmentSummary, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var summary AssignmentSummary
	if err := s.ensure(); err != nil {
		return summary, err
	}
	ok, err := s.permitted(87, "read")
	if err != nil {
		return summary, err
	}
	if !ok {
		return summary, errors.New("распределение недоступно для этой роли")
	}
	if err := s.conn.Exec("BEGIN"); err != nil {
		return summary, err
	}
	defer s.conn.Exec("ROLLBACK")
	if err := s.conn.Exec("SET LOCAL lock_timeout = '5s'"); err != nil {
		return summary, err
	}
	if err := s.conn.Exec("LOCK TABLE public.participant, public.master_class, public.participant_preference IN SHARE MODE"); err != nil {
		return summary, err
	}
	if err := s.conn.Exec("LOCK TABLE public.participant_assignment IN SHARE ROW EXCLUSIVE MODE"); err != nil {
		return summary, err
	}
	participants, err := s.conn.Query("SELECT id FROM public.participant ORDER BY id")
	if err != nil {
		return summary, err
	}
	workshops, err := s.conn.Query("SELECT id, event_format, max_participants FROM public.master_class ORDER BY id")
	if err != nil {
		return summary, err
	}
	prefs, err := s.conn.Query(`SELECT r.participant_id, r.master_class_id, r.priority
		FROM public.participant_preference r
		JOIN public.participant p ON p.id=r.participant_id
		JOIN public.master_class m ON m.id=r.master_class_id
		WHERE p.participation_format::text=m.event_format::text ORDER BY r.participant_id, r.master_class_id`)
	if err != nil {
		return summary, err
	}
	var choices []preference
	for _, r := range prefs.Rows {
		choices = append(choices, preference{as(r["participant_id"]), as(r["master_class_id"]), intval(r["priority"])})
	}
	selected := match(participants, workshops, choices)
	if err := s.conn.Exec("DELETE FROM public.participant_assignment"); err != nil {
		return summary, err
	}
	for _, a := range selected {
		if err := s.conn.Exec(`INSERT INTO public.participant_assignment(participant_id,master_class_id,priority)
			VALUES($1,$2,$3)`, a.participant, a.workshop, a.rank); err != nil {
			return AssignmentSummary{}, err
		}
		summary.RankSum += a.rank
	}
	if err := s.conn.Exec("COMMIT"); err != nil {
		return AssignmentSummary{}, err
	}
	summary.Assigned = len(selected)
	summary.Unassigned = len(participants.Rows) - len(selected)
	s.audit(fmt.Sprintf("assignment user=%s assigned=%d unassigned=%d", s.username, summary.Assigned, summary.Unassigned))
	return summary, nil
}
