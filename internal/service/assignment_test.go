package service

import (
	"careerapp/internal/db"
	"testing"
)

func TestMatchingReassignsForMaximumAttendance(t *testing.T) {
	people := db.Result{Rows: []map[string]any{{"id": "1"}, {"id": "2"}, {"id": "3"}}}
	classes := db.Result{Rows: []map[string]any{
		{"id": "1", "event_format": "offline", "max_participants": "1"},
		{"id": "2", "event_format": "offline", "max_participants": "1"},
		{"id": "3", "event_format": "offline", "max_participants": nil},
	}}
	selected := match(people, classes, []preference{
		{"1", "1", 1}, {"1", "2", 2}, {"2", "1", 1}, {"3", "3", 1},
	})
	if len(selected) != 2 || selected[0].workshop != "2" || selected[1].workshop != "1" {
		t.Fatalf("unexpected matching: %#v", selected)
	}
}
