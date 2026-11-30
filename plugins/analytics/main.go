package main

/*#include <stdlib.h>*/
import "C"
import (
	"encoding/json"
	"unsafe"
)

type metric struct {
	Title string `json:"title"`
	Kind  string `json:"kind"`
	SQL   string `json:"sql"`
	Dated bool   `json:"dated"`
}

var metrics = map[string]metric{
	"formats":    {"Форматы участия", "doughnut", `SELECT participation_format AS label,COUNT(*) AS value FROM participant GROUP BY participation_format ORDER BY participation_format`, false},
	"cities":     {"Участники по городам", "bar", `SELECT c.name AS label,COUNT(p.id) AS value FROM city c LEFT JOIN participant p ON p.city_id=c.id GROUP BY c.name ORDER BY COUNT(p.id) DESC, c.name LIMIT 10`, false},
	"schedule":   {"Мастер-классы по датам", "line", `SELECT to_char(event_date,'YYYY-MM-DD') AS label,COUNT(*) AS value FROM master_class WHERE ($1::date IS NULL OR event_date >= $1::date) AND ($2::date IS NULL OR event_date <= $2::date) GROUP BY event_date ORDER BY event_date`, true},
	"popular":    {"Популярность мастер-классов", "bar", `SELECT m.name AS label,COUNT(pp.participant_id) AS value FROM master_class m LEFT JOIN participant_preference pp ON pp.master_class_id=m.id WHERE ($1::date IS NULL OR m.event_date >= $1::date) AND ($2::date IS NULL OR m.event_date <= $2::date) GROUP BY m.id,m.name ORDER BY COUNT(pp.participant_id) DESC, m.name LIMIT 10`, true},
	"scores":     {"Баллы цифрового диктанта", "bar", `SELECT CASE WHEN dictation_score < 40 THEN '0–<40' WHEN dictation_score < 60 THEN '40–<60' WHEN dictation_score < 80 THEN '60–<80' ELSE '80+' END AS label, COUNT(*) AS value FROM participant WHERE dictation_score IS NOT NULL GROUP BY 1 ORDER BY 1`, false},
	"priorities": {"Приоритеты мастер-классов", "doughnut", `SELECT p.priority::text AS label,COUNT(*) AS value FROM participant_preference p JOIN master_class m ON m.id=p.master_class_id WHERE ($1::date IS NULL OR m.event_date >= $1::date) AND ($2::date IS NULL OR m.event_date <= $2::date) GROUP BY p.priority ORDER BY p.priority`, true},
}

//export ModuleInvoke
func ModuleInvoke(input *C.char) *C.char {
	var q struct {
		Action string `json:"action"`
		Name   string `json:"name"`
	}
	json.Unmarshal([]byte(C.GoString(input)), &q)
	m, ok := metrics[q.Name]
	var out any = map[string]string{"error": "неизвестная метрика"}
	if q.Action == "list" {
		out = map[string]any{"charts": metrics}
	} else if ok {
		out = m
	}
	b, _ := json.Marshal(out)
	return C.CString(string(b))
}

//export ModuleFree
func ModuleFree(p *C.char) { C.free(unsafe.Pointer(p)) }
func main()                {}
