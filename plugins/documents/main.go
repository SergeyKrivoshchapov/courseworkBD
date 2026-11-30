package main

/*#include <stdlib.h>*/
import "C"
import (
	"encoding/json"
	"unsafe"
)

type report struct {
	Title string `json:"title"`
	SQL   string `json:"sql"`
}

var reports = map[string]report{
	"assignments":  {"Назначения на мастер-классы", `SELECT concat_ws(' ',p.last_name,p.first_name,p.middle_name) AS participant,m.name AS workshop,m.event_date,a.priority,a.assigned_at FROM participant_assignment a JOIN participant p ON p.id=a.participant_id JOIN master_class m ON m.id=a.master_class_id ORDER BY m.event_date,m.name,p.last_name,p.first_name`},
	"participants": {"Реестр участников", `SELECT p.id,p.last_name || ' ' || p.first_name AS participant,c.name AS city,e.name AS school,p.school_grade,p.participation_format FROM participant p JOIN city c ON c.id=p.city_id JOIN educational_institution e ON e.id=p.educational_institution_id ORDER BY p.id`},
	"workshops":    {"Расписание мастер-классов", `SELECT m.id,m.name,m.event_date,m.event_format,m.max_participants,COALESCE(string_agg(DISTINCT c.room_number::text,', '),'—') AS classrooms FROM master_class m LEFT JOIN master_class_classroom mc ON mc.master_class_id=m.id LEFT JOIN classroom c ON c.id=mc.classroom_id GROUP BY m.id ORDER BY m.event_date,m.name`},
	"preferences":  {"Предпочтения участников", `SELECT p.last_name||' '||p.first_name AS participant,m.name AS workshop,pr.priority FROM participant_preference pr JOIN participant p ON p.id=pr.participant_id JOIN master_class m ON m.id=pr.master_class_id ORDER BY p.last_name,pr.priority DESC`},
	"dictation":    {"Результаты цифрового диктанта", `SELECT last_name||' '||first_name AS participant,dictation_score,certificate_type,prize_name FROM participant WHERE dictation_score IS NOT NULL ORDER BY dictation_score DESC`},
	"staff":        {"Преподаватели мастер-классов", `SELECT m.name AS workshop,t.last_name||' '||t.first_name AS teacher,w.organization_name AS workplace FROM master_class_teacher mt JOIN master_class m ON m.id=mt.master_class_id JOIN teacher t ON t.id=mt.teacher_id JOIN workplace w ON w.id=t.workplace_id ORDER BY m.name,t.last_name`},
}

//export ModuleInvoke
func ModuleInvoke(input *C.char) *C.char {
	var q struct {
		Action string `json:"action"`
		Name   string `json:"name"`
	}
	json.Unmarshal([]byte(C.GoString(input)), &q)
	r, ok := reports[q.Name]
	var out any = map[string]string{"error": "неизвестный документ"}
	if q.Action == "list" {
		out = map[string]any{"reports": reports}
	} else if ok {
		out = r
	}
	b, _ := json.Marshal(out)
	return C.CString(string(b))
}

//export ModuleFree
func ModuleFree(p *C.char) { C.free(unsafe.Pointer(p)) }
func main()                {}
