package tests

import (
	"careerapp/internal/db"
	"careerapp/internal/service"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
)

func TestPostgreSQLScenarios(t *testing.T) {
	port := os.Getenv("CAREER_TEST_PORT")
	if port == "" {
		t.Skip("set CAREER_TEST_PORT for a disposable initialized PostgreSQL")
	}
	pass := os.Getenv("CAREER_TEST_PASSWORD")
	s := service.New()
	defer s.Logout()
	must := func(t *testing.T, err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	reject := func(t *testing.T, err error) {
		t.Helper()
		if err == nil {
			t.Fatal("operation was unexpectedly permitted")
		}
	}
	login := func(user, password string) (service.LoginInfo, error) {
		return s.Login("127.0.0.1", port, "career_event_db", user, password, "disable")
	}

	t.Run("01_authentication", func(t *testing.T) {
		_, err := login("manager_user", "wrong-password")
		if err == nil || err.Error() != "неверный пароль" {
			t.Fatalf("unexpected wrong-password message: %v", err)
		}
		_, err = login("missing_career_user_for_test", pass)
		if err == nil || err.Error() != "такой логин не найден" {
			t.Fatalf("unexpected missing-login message: %v", err)
		}
		_, err = s.Login("127.0.0.1", "1", "career_event_db", "manager_user", pass, "disable")
		if err == nil || !strings.Contains(err.Error(), "нет соединения с PostgreSQL") {
			t.Fatalf("unexpected connection error: %v", err)
		}
		_, err = s.Meta("city")
		reject(t, err)
		_, err = login("manager_user", pass)
		must(t, err)
	})
	t.Run("restore_connection_after_backend_termination", func(t *testing.T) {
		other, err := db.Open("127.0.0.1", port, "career_event_db", "manager_user", pass, "disable")
		must(t, err)
		defer other.Close()
		sessionPID := func() any {
			row, err := other.Query(`SELECT pid FROM pg_stat_activity
				WHERE usename = current_user AND pid <> pg_backend_pid()
				  AND query LIKE '%JOIN app_meta.user_permission%'
				ORDER BY backend_start DESC LIMIT 1`)
			must(t, err)
			if len(row.Rows) != 1 {
				t.Fatal("could not find the menu session")
			}
			return row.Rows[0]["pid"]
		}
		pid := sessionPID()
		stopped, err := other.Query("SELECT pg_terminate_backend($1::integer, 2000) AS stopped", pid)
		must(t, err)
		if stopped.Rows[0]["stopped"] != "t" {
			t.Fatal("test session was not terminated")
		}
		_, err = s.Menu()
		must(t, err)
		if sessionPID() == pid {
			t.Fatal("expected a new PostgreSQL session")
		}
	})
	t.Run("registration_roles", func(t *testing.T) {
		username := fmt.Sprintf("qa_signup_%x", time.Now().UnixNano())
		for _, scenario := range []struct {
			account, password, role string
			allowed                 bool
		}{
			{"career_auth_probe", "career-event-login-lookup", "volunteer", false},
			{"career_auth_probe", "career-event-login-lookup", "administrator", false},
			{"manager_user", pass, "volunteer", true},
			{"manager_user", pass, "administrator", false},
		} {
			conn, err := db.Open("127.0.0.1", port, "career_event_db", scenario.account, scenario.password, "disable")
			must(t, err)
			must(t, conn.Exec("BEGIN"))
			err = conn.Exec("SELECT app_auth.register_account($1, $2, $3)", username, "TemporarySignup2026!", scenario.role)
			rollback := conn.Exec("ROLLBACK")
			conn.Close()
			must(t, rollback)
			if scenario.allowed {
				must(t, err)
			} else {
				var pg *pgconn.PgError
				if !errors.As(err, &pg) || pg.Code != "42501" {
					t.Fatalf("%s assigning %s: expected denial, got %v", scenario.account, scenario.role, err)
				}
			}
		}
	})
	t.Run("02_references_and_search", func(t *testing.T) {
		label := fmt.Sprintf("ТЕСТ %x", time.Now().UnixNano())
		must(t, s.Write("city", "create", map[string]any{"name": label}, nil))
		rows, err := s.Read("city", strings.ToLower(label), "name", true, 10, 0)
		must(t, err)
		if len(rows.Rows) != 1 {
			t.Fatalf("wrong city rows: %#v", rows)
		}
		key := map[string]any{"id": rows.Rows[0]["id"]}
		must(t, s.Write("city", "update", map[string]any{"name": label + " 2"}, key))
		must(t, s.Write("city", "delete", nil, key))
		reject(t, s.Write("city", "delete", nil, key))
		found, err := s.Read("participant", "Новосибирск", "city_id", false, 10, 0)
		must(t, err)
		if len(found.Rows) == 0 {
			t.Fatal("foreign key label was not found")
		}
		city, err := s.Read("city", "Новосибирск", "", false, 1, 0)
		must(t, err)
		if len(city.Rows) != 1 {
			t.Fatal("missing city referenced by the participant fixture")
		}
		err = s.Write("city", "delete", nil, map[string]any{"id": city.Rows[0]["id"]})
		if err == nil || err.Error() != "Нельзя удалить запись: на неё ссылаются другие записи." {
			t.Fatalf("unexpected error deleting a referenced city: %v", err)
		}
		injected, err := s.Read("participant", "' OR 1=1 --", "", false, 10, 0)
		must(t, err)
		if injected.Total != 0 {
			t.Fatal("search must treat the input as text")
		}
		reject(t, s.Write("city", "create", map[string]any{"name": " "}, nil))
		for _, payload := range []map[string]any{{"email": "not-an-email"}, {"phone": "bad number"}, {"dictation_score": "NaN"}} {
			reject(t, s.Write("participant", "update", payload, map[string]any{"id": "1"}))
		}
		reject(t, s.Write("master_class", "update", map[string]any{"event_date": "2026-02-30"}, map[string]any{"id": "1"}))
	})
	t.Run("record_validation_on_create_and_update", func(t *testing.T) {
		name := fmt.Sprintf("QA %x", time.Now().UnixNano())
		must(t, s.Write("city", "create", map[string]any{"name": name}, nil))
		t.Cleanup(func() {
			rows, err := s.Read("city", name, "", false, 1, 0)
			if err == nil && len(rows.Rows) == 1 {
				err = s.Write("city", "delete", nil, map[string]any{"id": rows.Rows[0]["id"]})
			}
			if err != nil {
				t.Errorf("remove validation fixture: %v", err)
			}
		})
		err := s.Write("city", "create", map[string]any{"name": name}, nil)
		if err == nil || !strings.Contains(err.Error(), "уже существует") {
			t.Fatalf("expected a readable duplicate error, got %v", err)
		}
		reject(t, s.Write("city", "create", map[string]any{"name": ""}, nil))
		reject(t, s.Write("city", "update", map[string]any{"name": " "}, map[string]any{"id": "1"}))
		err = s.Write("participant", "update", map[string]any{"consent_url": "not-a-link"}, map[string]any{"id": "1"})
		if err == nil || !strings.Contains(err.Error(), "укажите ссылку") {
			t.Fatalf("expected a readable URL error, got %v", err)
		}
	})
	t.Run("table_filter_sort_and_export", func(t *testing.T) {
		filters := []service.TableFilter{
			{Column: "event_date", Operator: "gte", Value: "2026-11-01"},
			{Column: "event_date", Operator: "lte", Value: "2026-11-02"},
			{Column: "target_age", Operator: "gte", Value: "15"},
		}
		query := service.TableQuery{
			Filters: filters,
			Sort:    []service.TableSort{{Column: "event_date", Descending: true}, {Column: "target_age", Descending: true}},
		}
		page, err := s.ReadTable("master_class", query, 1, 0)
		must(t, err)
		if page.Total != 4 || len(page.Rows) != 1 || page.Rows[0]["target_age"] != "16" || page.Rows[0]["event_date"] != "2026-11-02" {
			t.Fatalf("unexpected first page: %#v", page)
		}
		csv, err := s.ExportTable("master_class", query, "csv")
		must(t, err)
		if strings.Count(string(csv), "\n") != 5 {
			t.Fatalf("export lost matching rows: %q", csv)
		}
		full, err := s.ReadTable("participant", service.TableQuery{Filters: []service.TableFilter{
			{Column: "city_id", Operator: "contains", Value: "Новосибирск"},
			{Column: "dictation_score", Operator: "not_empty"},
		}}, 100, 0)
		must(t, err)
		if full.Total != 1 {
			t.Fatalf("foreign or nullness filter: %#v", full)
		}
		_, err = s.ReadTable("participant", service.TableQuery{Filters: []service.TableFilter{{Column: "unknown", Operator: "eq", Value: "1"}}}, 100, 0)
		reject(t, err)
	})
	t.Run("physical_model_types", func(t *testing.T) {
		preferences, err := s.Meta("participant_preference")
		must(t, err)
		for _, c := range preferences.Columns {
			if c.Primary && (c.Name != "id" || c.Type != "integer" || !c.Identity) {
				t.Fatalf("preference primary key must be a generated integer: %#v", c)
			}
		}
		participants, err := s.Meta("participant")
		must(t, err)
		if grades := participants.Options["school_grade"]; len(grades) != 11 || grades[10].Value != "11" {
			t.Fatalf("unexpected grade options: %#v", grades)
		}
		classrooms, err := s.Read("master_class_classroom", "501", "classroom_id", false, 10, 0)
		must(t, err)
		if classrooms.Total != 1 {
			t.Fatalf("numeric classroom label must be searchable: %#v", classrooms)
		}
		reject(t, s.Write("city", "create", map[string]any{"name": strings.Repeat("Я", 26)}, nil))
	})
	t.Run("03_documents_and_SQL", func(t *testing.T) {
		for _, name := range []string{"participants", "workshops", "preferences", "dictation", "staff", "assignments"} {
			_, err := s.RunReport(name)
			must(t, err)
		}
		for _, q := range []string{"DELETE FROM public.city", "SELCT 1", "SELECT 1; SELECT 2",
			"SELECT 1 INTO TEMP TABLE test_readonly", "SELECT id FROM public.city FOR UPDATE",
			"WITH selected AS (SELECT 1) UPDATE public.city SET name = name WHERE false",
			"WITH written AS (DELETE FROM public.city WHERE false RETURNING id) SELECT * FROM written",
			"SELECT * FROM generate_series(1, 5001)"} {
			_, err := s.RunSQL(q)
			reject(t, err)
		}
		r, err := s.RunSQL("SELECT\n 1 AS n WHERE false;")
		must(t, err)
		if len(r.Rows) != 0 || len(r.Columns) != 1 || r.Columns[0] != "n" {
			t.Fatalf("empty result: %#v", r)
		}
		r, err = s.RunSQL("SELECT 1 AS n, 'semi;colon' AS n;")
		must(t, err)
		if len(r.Rows) != 1 || r.Rows[0]["n_2"] != "semi;colon" {
			t.Fatalf("query result: %#v", r)
		}
		r, err = s.RunSQL("WITH sample AS (SELECT 42 AS n) SELECT n FROM sample;")
		must(t, err)
		if len(r.Rows) != 1 || r.Rows[0]["n"] != "42" {
			t.Fatalf("read-only CTE: %#v", r)
		}
	})
	t.Run("04_analytics_and_assignment", func(t *testing.T) {
		results, err := s.Analytics("2026-11-01", "2026-11-03")
		must(t, err)
		if len(results.Charts) != 6 || len(results.Charts[2].Labels) != 3 {
			t.Fatalf("filters or charts: %#v", results)
		}
		_, err = s.Analytics("2026-11-05", "2026-11-01")
		reject(t, err)
		summary, err := s.Assign()
		must(t, err)
		if summary.Assigned != 22 || summary.Unassigned != 0 || summary.RankSum != 24 {
			t.Fatalf("unexpected initial assignments: %#v", summary)
		}
		rows, err := s.RunReport("assignments")
		must(t, err)
		if rows.Total != summary.Assigned {
			t.Fatal("assignments were not stored")
		}
	})
	t.Run("05_LR5_roles", func(t *testing.T) {
		for _, who := range []string{"coordinator", "registrar", "volunteer", "teacher", "reader", "admin"} {
			info, err := login(who+"_user", pass)
			must(t, err)
			for _, item := range info.Menu {
				if item.Handler == "report" {
					_, err = s.RunReport(item.Entity)
					must(t, err)
				}
			}
		}
		_, err := login("coordinator_user", pass)
		must(t, err)
		teacher, err := s.Meta("teacher")
		must(t, err)
		if !teacher.CanUpdate || teacher.CanDelete {
			t.Fatalf("coordinator teacher rights: %#v", teacher)
		}
		rights, err := s.RunSQL("SELECT user_id,r,w,e,d FROM app_meta.user_permission WHERE menu_id=22")
		must(t, err)
		if len(rights.Rows) != 1 || rights.Rows[0]["user_id"] != "coordinator_user" ||
			rights.Rows[0]["r"] != "t" || rights.Rows[0]["w"] != "t" ||
			rights.Rows[0]["e"] != "t" || rights.Rows[0]["d"] != "f" {
			t.Fatalf("expected current user's individual rights: %#v", rights.Rows)
		}
		_, err = s.RunSQL("SELECT public.count_first_priority(1)")
		must(t, err)
		_, err = login("volunteer_user", pass)
		must(t, err)
		_, err = s.RunSQL("SELECT public.count_first_priority(1)")
		reject(t, err)
		reject(t, s.Write("participant", "update", map[string]any{"first_name": "Запрет"}, map[string]any{"id": "1"}))
		_, err = s.Assign()
		reject(t, err)
	})
	t.Run("06_change_password", func(t *testing.T) {
		const user = "coordinator_user"
		const replacement = "TemporaryReplacement2026"
		_, err := login(user, pass)
		must(t, err)
		reject(t, s.ChangePassword("incorrect", replacement))
		must(t, s.ChangePassword(pass, replacement))
		t.Cleanup(func() {
			_, err := login(user, replacement)
			if err == nil {
				err = s.ChangePassword(replacement, pass)
			}
			if err != nil {
				t.Errorf("restore test password: %v", err)
			}
		})
		_, err = login(user, pass)
		reject(t, err)
		_, err = login(user, replacement)
		must(t, err)
	})
	t.Run("07_scan_storage", func(t *testing.T) {
		_, err := login("registrar_user", pass)
		must(t, err)
		pdf := []byte("%PDF-1.4\n")
		reject(t, s.AttachConsent("1", "test.txt", []byte("plain text")))
		must(t, s.AttachConsent("1", "test.pdf", pdf))
		name, scan, err := s.Consent("1")
		must(t, err)
		if name != "test.pdf" || string(scan) != string(pdf) {
			t.Fatalf("scan: %q %q", name, scan)
		}
	})
}
