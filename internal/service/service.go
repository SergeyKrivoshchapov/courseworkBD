package service

import (
	"careerapp/internal/db"
	"careerapp/internal/plugin"

	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/mail"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgconn"
)

// Every operation is synchronized: PostgreSQL transaction state belongs to one connection.
type Service struct {
	mu                       sync.Mutex
	conn                     *db.Conn
	username, role, password string
	host, port, name, ssl    string
	modules                  map[string]*plugin.Module
	log                      *log.Logger
}
type LoginInfo struct {
	Username string     `json:"username"`
	Role     string     `json:"role"`
	Menu     []MenuItem `json:"menu"`
}
type MenuItem struct {
	ID      int    `json:"id"`
	Parent  int    `json:"parent"`
	Caption string `json:"caption"`
	Module  string `json:"module"`
	Handler string `json:"handler"`
	Entity  string `json:"entity"`
	Read    bool   `json:"read"`
	Create  bool   `json:"create"`
	Update  bool   `json:"update"`
	Delete  bool   `json:"delete"`
}
type Column struct {
	Name      string `json:"name"`
	Type      string `json:"type"`
	Nullable  bool   `json:"nullable"`
	Default   string `json:"default"`
	Identity  bool   `json:"identity"`
	Primary   bool   `json:"primary"`
	Foreign   string `json:"foreign"`
	MaxLength int    `json:"maxLength"`
}
type Option struct {
	Value string `json:"value"`
	Label string `json:"label"`
}
type TableMeta struct {
	Name      string              `json:"name"`
	Columns   []Column            `json:"columns"`
	Options   map[string][]Option `json:"options"`
	CanRead   bool                `json:"canRead"`
	CanCreate bool                `json:"canCreate"`
	CanUpdate bool                `json:"canUpdate"`
	CanDelete bool                `json:"canDelete"`
}
type QueryResponse struct {
	Columns []string         `json:"columns"`
	Rows    []map[string]any `json:"rows"`
	Total   int              `json:"total"`
}
type Chart struct {
	Key    string    `json:"key"`
	Title  string    `json:"title"`
	Kind   string    `json:"kind"`
	Labels []string  `json:"labels"`
	Values []float64 `json:"values"`
	Dated  bool      `json:"dated"`
}
type Dashboard struct {
	Charts  []Chart `json:"charts"`
	Updated string  `json:"updated"`
}

var entities = map[string]string{"city": "Города", "educational_institution": "Учебные заведения", "classroom": "Аудитории", "position": "Должности", "structural_unit": "Структурные подразделения", "workplace": "Места работы", "academic_degree": "Учёные степени", "study_group": "Учебные группы", "specialty": "Специальности", "faculty": "Факультеты", "participant": "Участники", "master_class": "Мастер-классы", "teacher": "Преподаватели", "volunteer": "Волонтёры", "participant_preference": "Предпочтения участников", "master_class_classroom": "Аудитории мастер-классов", "master_class_teacher": "Преподаватели мастер-классов", "teacher_academic_degree": "Учёные степени преподавателей", "master_class_volunteer": "Волонтёры мастер-классов"}
var reportMenu = map[string]int{"participants": 29, "workshops": 30, "preferences": 31, "dictation": 32, "staff": 33, "assignments": 34}
var enumLabels = map[string]map[string]string{
	"participation_format": {"offline": "Очно", "online": "Онлайн"},
	"event_format":         {"offline": "Очно", "online": "Онлайн"},
	"certificate_type":     {"participant": "Участник", "winner": "Победитель", "prize_winner": "Призёр"},
	"name": {
		"Кандидат физ.-мат. наук": "Кандидат физико-математических наук",
		"Доктор физ.-мат. наук":   "Доктор физико-математических наук",
	},
}
var dates = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
var phoneFormat = regexp.MustCompile(`^[+0-9() -]+$`)
var readQuery = regexp.MustCompile(`(?i)^(SELECT|WITH)\b`)
var ids = regexp.MustCompile(`^[a-z][a-z_]*$`)

func New() *Service {
	path := filepath.Join(os.TempDir(), "career_event_audit.log")
	if base, e := os.UserConfigDir(); e == nil {
		path = filepath.Join(base, "career-event", "audit.log")
	}
	_ = os.MkdirAll(filepath.Dir(path), 0700)
	f, e := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	var logger *log.Logger
	if e == nil {
		logger = log.New(f, "career-event ", log.LstdFlags)
	} else {
		logger = log.New(os.Stderr, "career-event ", log.LstdFlags)
	}
	return &Service{modules: map[string]*plugin.Module{}, log: logger}
}
func (s *Service) audit(event string) { s.log.Println(event) }
func (s *Service) module(name string) (*plugin.Module, error) {
	if m := s.modules[name]; m != nil {
		return m, nil
	}
	ext := ".so"
	if runtime.GOOS == "windows" {
		ext = ".dll"
	}
	base := os.Getenv("CAREER_PLUGIN_DIR")
	var candidates []string
	if base != "" {
		candidates = append(candidates, filepath.Join(base, name+ext))
	} else {
		candidates = append(candidates, filepath.Join("build", "plugins", name+ext), filepath.Join("..", "build", "plugins", name+ext))
		if executable, e := os.Executable(); e == nil {
			candidates = append(candidates, filepath.Join(filepath.Dir(executable), "plugins", name+ext))
		}
	}
	var last error
	for _, path := range candidates {
		full, e := filepath.Abs(path)
		if e != nil {
			last = e
			continue
		}
		m, e := plugin.Load(full)
		if e == nil {
			s.modules[name] = m
			return m, nil
		}
		last = e
	}
	return nil, fmt.Errorf("плагин %s не загружен: %w", name, last)
}
func diagnoseLogin(host, port, database, username, ssl string) error {
	probe, err := db.Open(host, port, database, "career_auth_probe", "career-event-login-lookup", ssl)
	if err != nil {
		return fmt.Errorf("проверка логина недоступна: %w", err)
	}
	defer probe.Close()
	result, err := probe.Query("SELECT app_auth.login_exists($1) AS found", username)
	if err != nil || len(result.Rows) != 1 {
		return errors.New("не удалось проверить логин: требуется настройка службы аутентификации")
	}
	if !boolval(result.Rows[0]["found"]) {
		return errors.New("такой логин не найден")
	}
	return errors.New("неверный пароль")
}

func (s *Service) Login(host, port, name, user, password, ssl string) (LoginInfo, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.clearSession()
	conn, err := db.Open(host, port, name, user, password, ssl)
	if err != nil {
		s.audit(fmt.Sprintf("failed login %q", user))
		if errors.Is(err, db.ErrCredentials) {
			err = diagnoseLogin(host, port, name, user, ssl)
		}
		return LoginInfo{}, err
	}
	s.conn = conn
	s.username = user
	s.password = password
	s.host = host
	s.port = port
	s.name = name
	s.ssl = ssl
	role, err := connectionRole(conn)
	if err != nil {
		s.clearSession()
		return LoginInfo{}, err
	}
	s.role = role
	menu, e := s.menuLocked()
	if e != nil {
		s.clearSession()
		return LoginInfo{}, e
	}
	s.audit("login user=" + user + " role=" + s.role)
	return LoginInfo{Username: user, Role: s.role, Menu: menu}, nil
}
func (s *Service) Logout() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.audit("logout user=" + s.username)
	s.clearSession()
}
func (s *Service) clearSession() {
	if s.conn != nil {
		s.conn.Close()
		s.conn = nil
	}
	s.username, s.role, s.password = "", "", ""
}

func connectionRole(conn *db.Conn) (string, error) {
	result, err := conn.Query(`SELECT app_meta.session_role() AS role_code`)
	if err != nil {
		return "", err
	}
	if len(result.Rows) != 1 || as(result.Rows[0]["role_code"]) == "" {
		return "", errors.New("для пользователя не настроены права приложения")
	}
	return as(result.Rows[0]["role_code"]), nil
}

func (s *Service) ensure() error {
	if s.username == "" {
		return errors.New("сначала выполните вход")
	}
	if s.conn != nil {
		if s.conn.Ping() == nil {
			return nil
		}
		s.conn.Close()
		s.conn = nil
	}

	// Reconnect before an operation starts. A failed operation may already
	// have changed the database and must never be replayed automatically.
	conn, err := db.Open(s.host, s.port, s.name, s.username, s.password, s.ssl)
	if errors.Is(err, db.ErrCredentials) {
		s.clearSession()
		return errors.New("учётные данные изменились. Выйдите из профиля и войдите снова")
	}
	if err != nil {
		return fmt.Errorf("не удалось восстановить соединение: %w", err)
	}
	role, err := connectionRole(conn)
	if err != nil {
		conn.Close()
		return fmt.Errorf("не удалось восстановить сеанс: %w", err)
	}
	if role != s.role {
		conn.Close()
		s.clearSession()
		return errors.New("роль пользователя изменилась. Выйдите из профиля и войдите снова")
	}
	s.conn = conn
	s.audit("connection restored user=" + s.username)
	return nil
}
func as(v any) string {
	if v == nil {
		return ""
	}
	return fmt.Sprint(v)
}
func intval(v any) int   { n, _ := strconv.Atoi(as(v)); return n }
func boolval(v any) bool { return as(v) == "t" || as(v) == "true" }
func (s *Service) menuLocked() ([]MenuItem, error) {
	if err := s.ensure(); err != nil {
		return nil, err
	}
	r, err := s.conn.Query(`SELECT m.id,COALESCE(m.parent_id,0) AS parent,m.caption,COALESCE(m.module,'') AS module,COALESCE(m.handler,'') AS handler,COALESCE(m.entity_name,'') AS entity,COALESCE(p.can_read,false) AS read,COALESCE(p.can_create,false) AS create,COALESCE(p.can_update,false) AS update,COALESCE(p.can_delete,false) AS delete FROM app_meta.menu m JOIN app_meta.role_permission p ON p.menu_id=m.id WHERE p.role_code=$1 AND p.can_read ORDER BY m.display_order,m.id`, s.role)
	if err != nil {
		return nil, err
	}
	out := []MenuItem{}
	for _, v := range r.Rows {
		out = append(out, MenuItem{intval(v["id"]), intval(v["parent"]), as(v["caption"]), as(v["module"]), as(v["handler"]), as(v["entity"]), boolval(v["read"]), boolval(v["create"]), boolval(v["update"]), boolval(v["delete"])})
	}
	return out, nil
}
func (s *Service) Menu() ([]MenuItem, error) { s.mu.Lock(); defer s.mu.Unlock(); return s.menuLocked() }
func (s *Service) permitted(menuID int, op string) (bool, error) {
	r, err := s.conn.Query(`SELECT can_read,can_create,can_update,can_delete FROM app_meta.role_permission WHERE menu_id=$1 AND role_code=$2`, menuID, s.role)
	if err != nil {
		return false, err
	}
	if len(r.Rows) != 1 {
		return false, nil
	}
	return boolval(r.Rows[0]["can_"+op]), nil
}
func (s *Service) entityMenu(table string) (int, error) {
	if _, ok := entities[table]; !ok || !ids.MatchString(table) {
		return 0, errors.New("таблица не разрешена приложением")
	}
	r, err := s.conn.Query(`SELECT id FROM app_meta.menu WHERE entity_name=$1 AND handler='table' LIMIT 1`, table)
	if err != nil {
		return 0, err
	}
	if len(r.Rows) == 0 {
		return 0, errors.New("таблица отсутствует в меню")
	}
	return intval(r.Rows[0]["id"]), nil
}
func (s *Service) checkTable(table, op string) error {
	if err := s.ensure(); err != nil {
		return err
	}
	id, e := s.entityMenu(table)
	if e != nil {
		return e
	}
	ok, e := s.permitted(id, op)
	if e != nil {
		return e
	}
	if !ok {
		return errors.New("операция запрещена ролью приложения")
	}
	privilege := map[string]string{"read": "SELECT", "create": "INSERT", "update": "UPDATE", "delete": "DELETE"}[op]
	r, e := s.conn.Query(`SELECT has_table_privilege(current_user,$1,$2) AS allowed`, "public."+table, privilege)
	if e != nil {
		return e
	}
	if len(r.Rows) == 0 || !boolval(r.Rows[0]["allowed"]) {
		return fmt.Errorf("нет привилегии %s в PostgreSQL для %s", privilege, table)
	}
	return nil
}
func (s *Service) columns(table string) ([]Column, error) {
	q := `SELECT a.attname AS name, format_type(a.atttypid,a.atttypmod) AS type,NOT a.attnotnull AS nullable,COALESCE(pg_get_expr(ad.adbin,ad.adrelid),'') AS default_expr,
 (a.attidentity <> '' OR pg_get_serial_sequence(format('%I.%I',n.nspname,c.relname),a.attname) IS NOT NULL) AS identity_col,
 CASE WHEN a.atttypid = 'varchar'::regtype AND a.atttypmod > 4 THEN a.atttypmod-4 ELSE 0 END AS max_length,
 EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=c.oid AND i.indisprimary AND a.attnum=ANY(i.indkey)) AS primary_col,
 COALESCE((SELECT rf.relname FROM pg_constraint f JOIN pg_class rf ON rf.oid=f.confrelid WHERE f.conrelid=c.oid AND f.contype='f' AND a.attnum=ANY(f.conkey) LIMIT 1),'') AS foreign_table
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped LEFT JOIN pg_attrdef ad ON ad.adrelid=c.oid AND ad.adnum=a.attnum WHERE n.nspname='public' AND c.relname=$1 ORDER BY a.attnum`
	r, e := s.conn.Query(q, table)
	if e != nil {
		return nil, e
	}
	out := []Column{}
	for _, v := range r.Rows {
		out = append(out, Column{Name: as(v["name"]), Type: as(v["type"]), Nullable: boolval(v["nullable"]), Default: as(v["default_expr"]), Identity: boolval(v["identity_col"]), Primary: boolval(v["primary_col"]), Foreign: as(v["foreign_table"]), MaxLength: intval(v["max_length"])})
	}
	return out, nil
}
func (s *Service) metaLocked(table string) (TableMeta, error) {
	if e := s.checkTable(table, "read"); e != nil {
		return TableMeta{}, e
	}
	cols, e := s.columns(table)
	if e != nil {
		return TableMeta{}, e
	}
	out := TableMeta{Name: table, Columns: cols, Options: map[string][]Option{}, CanRead: true}
	enumOptions, e := s.conn.Query(`SELECT a.attname AS field, e.enumlabel AS value
 FROM pg_attribute a JOIN pg_enum e ON e.enumtypid = a.atttypid
 WHERE a.attrelid = $1::regclass AND a.attnum > 0 AND NOT a.attisdropped
 ORDER BY a.attnum, e.enumsortorder`, "public."+table)
	if e != nil {
		return TableMeta{}, e
	}
	for _, row := range enumOptions.Rows {
		field, value := as(row["field"]), as(row["value"])
		label := value
		if choices, ok := enumLabels[field]; ok && choices[value] != "" {
			label = choices[value]
		}
		out.Options[field] = append(out.Options[field], Option{value, label})
	}
	for _, c := range cols {
		if c.Foreign == "" {
			continue
		}
		if _, ok := entities[c.Foreign]; !ok {
			continue
		}
		// Lookup only where PostgreSQL explicitly allows SELECT on the referenced table.
		chk, e := s.conn.Query(`SELECT has_table_privilege(current_user,$1,'SELECT') AS allowed`, "public."+c.Foreign)
		if e != nil || len(chk.Rows) == 0 || !boolval(chk.Rows[0]["allowed"]) {
			continue
		}
		sel := `SELECT id::text AS value, (` + labelSQL(c.Foreign, "r") + `)::text AS label FROM public.` + db.Quote(c.Foreign) + ` r ORDER BY label,id`
		r, e := s.conn.Query(sel)
		if e != nil {
			continue
		}
		opts := []Option{}
		for _, v := range r.Rows {
			opts = append(opts, Option{as(v["value"]), as(v["label"])})
		}
		out.Options[c.Name] = opts
	}
	for _, op := range []string{"create", "update", "delete"} {
		if s.checkTable(table, op) == nil {
			switch op {
			case "create":
				out.CanCreate = true
			case "update":
				out.CanUpdate = true
			case "delete":
				out.CanDelete = true
			}
		}
	}
	return out, nil
}
func (s *Service) Meta(table string) (TableMeta, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.metaLocked(table)
}
func labelSQL(table, alias string) string {
	switch table {
	case "classroom":
		return alias + ".room_number"
	case "academic_degree":
		name := alias + ".name::text"
		return "CASE " + name +
			" WHEN 'Кандидат физ.-мат. наук' THEN 'Кандидат физико-математических наук'" +
			" WHEN 'Доктор физ.-мат. наук' THEN 'Доктор физико-математических наук'" +
			" ELSE " + name + " END"
	case "workplace":
		return "concat_ws(' · ', " + alias + ".organization_name," + alias + ".organization_type)"
	case "teacher", "volunteer", "participant":
		return "concat_ws(' ', " + alias + ".last_name," + alias + ".first_name," + alias + ".middle_name)"
	default:
		return alias + ".name"
	}
}

func keys(cols []Column) map[string]Column {
	m := map[string]Column{}
	for _, c := range cols {
		m[c.Name] = c
	}
	return m
}
func checkValue(column Column, v any) error {
	text := strings.TrimSpace(as(v))
	if text == "" {
		if column.Nullable {
			return nil
		}
		return fmt.Errorf("поле %s не может быть пустым", column.Name)
	}
	if column.MaxLength > 0 && utf8.RuneCountInString(as(v)) > column.MaxLength {
		return fmt.Errorf("поле %s: не более %d символов", column.Name, column.MaxLength)
	}
	switch column.Name {
	case "phone":
		count := 0
		for _, c := range text {
			if c >= '0' && c <= '9' {
				count++
			}
		}
		if count < 10 || !phoneFormat.MatchString(text) || strings.Contains(text[1:], "+") {
			return errors.New("введите телефон в формате +79130000001")
		}
	case "email":
		address, err := mail.ParseAddress(text)
		if err != nil || address.Address != text {
			return errors.New("введите электронную почту в формате name@example.org")
		}
	case "consent_url", "stream_url":
		address, err := url.Parse(text)
		if err != nil || address.Hostname() == "" || (address.Scheme != "https" && address.Scheme != "http") {
			return fmt.Errorf("поле %s: укажите ссылку с http:// или https://", column.Name)
		}
	case "event_date":
		if _, err := time.Parse("2006-01-02", text); err != nil {
			return errors.New("укажите дату в формате ГГГГ-ММ-ДД")
		}
	case "dictation_score":
		score, err := strconv.ParseFloat(text, 64)
		if err != nil || math.IsNaN(score) || math.IsInf(score, 0) || score < 0 {
			return errors.New("балл диктанта должен быть неотрицательным числом")
		}
	}
	return nil
}

func recordWriteError(action string, err error) error {
	var pg *pgconn.PgError
	if !errors.As(err, &pg) {
		return err
	}
	switch pg.Code {
	case "23502":
		return fmt.Errorf("обязательное поле %s не заполнено", pg.ColumnName)
	case "23503":
		if action == "delete" {
			return errors.New("Нельзя удалить запись: на неё ссылаются другие записи.")
		}
		return errors.New("Выбранная связанная запись не существует.")
	case "23505":
		return errors.New("запись с таким уникальным значением уже существует")
	case "23514":
		return errors.New("значение нарушает ограничение таблицы: проверьте диапазон и обязательные поля выбранного формата")
	case "22P02", "22003", "22001", "22007", "22008":
		return errors.New("проверьте формат, длину и диапазон введённых значений")
	default:
		return fmt.Errorf("PostgreSQL не сохранил изменение (SQLSTATE %s)", pg.Code)
	}
}

func (s *Service) Write(table, action string, values, key map[string]any) (err error) {
	defer func() {
		if err != nil {
			s.audit(fmt.Sprintf("write rejected table=%q operation=%q", table, action))
			err = recordWriteError(action, err)
		}
	}()
	s.mu.Lock()
	defer s.mu.Unlock()
	if action != "create" && action != "update" && action != "delete" {
		return errors.New("неизвестная операция")
	}
	if e := s.checkTable(table, action); e != nil {
		return e
	}
	cols, e := s.columns(table)
	if e != nil {
		return e
	}
	allowed := keys(cols)
	cond := []string{}
	args := []any{}
	for _, c := range cols {
		if !c.Primary || action == "create" {
			continue
		}
		v, ok := key[c.Name]
		if !ok || v == nil || as(v) == "" {
			return fmt.Errorf("не задан ключ %s", c.Name)
		}
		args = append(args, v)
		cond = append(cond, db.Quote(c.Name)+"=$"+strconv.Itoa(len(args)))
	}
	if action != "create" && len(cond) == 0 {
		return errors.New("не указан первичный ключ")
	}
	if action == "delete" {
		var deleted db.Result
		deleted, e = s.conn.Query(`DELETE FROM public.`+db.Quote(table)+` WHERE `+strings.Join(cond, " AND ")+` RETURNING 1`, args...)
		if e == nil && len(deleted.Rows) == 0 {
			return errors.New("запись уже удалена")
		}
		if e == nil {
			s.audit("delete " + table + " by " + s.username)
		}
		return e
	}
	if len(values) == 0 {
		return errors.New("не заполнены данные")
	}
	for field := range values {
		c, ok := allowed[field]
		if !ok || c.Identity {
			return fmt.Errorf("редактирование поля %s запрещено", field)
		}
		if action == "update" && c.Primary {
			return fmt.Errorf("ключ %s нельзя редактировать", field)
		}
	}
	for _, c := range cols {
		if _, ok := values[c.Name]; !ok && action == "create" && !c.Nullable && !c.Identity && c.Default == "" {
			return fmt.Errorf("обязательное поле %s не заполнено", c.Name)
		}
	}
	for field, value := range values {
		if e := checkValue(allowed[field], value); e != nil {
			return e
		}
	}
	modName := "tables"
	if table == "city" || table == "educational_institution" || table == "classroom" || table == "position" || table == "structural_unit" || table == "workplace" || table == "academic_degree" || table == "study_group" || table == "specialty" || table == "faculty" {
		modName = "references"
	}
	m, e := s.module(modName)
	if e != nil {
		return e
	}
	if _, e = m.Invoke(map[string]any{"action": "validate", "entity": table, "data": values}); e != nil {
		return e
	}
	fields := make([]string, 0, len(values))
	for k := range values {
		fields = append(fields, k)
	}
	sort.Strings(fields)
	for _, name := range fields {
		c := allowed[name]
		v := values[name]
		if strings.TrimSpace(as(v)) == "" && c.Nullable {
			v = nil
		}
		args = append(args, v)
	}
	query := ""
	if action == "create" {
		colsQ := []string{}
		slots := []string{}
		for i, name := range fields {
			colsQ = append(colsQ, db.Quote(name))
			slots = append(slots, "$"+strconv.Itoa(i+1))
		}
		query = `INSERT INTO public.` + db.Quote(table) + ` (` + strings.Join(colsQ, ",") + `) VALUES (` + strings.Join(slots, ",") + `)`
	}
	if action == "update" {
		set := []string{}
		for i, name := range fields {
			set = append(set, db.Quote(name)+"=$"+strconv.Itoa(len(cond)+i+1))
		}
		query = `UPDATE public.` + db.Quote(table) + ` SET ` + strings.Join(set, ",") + ` WHERE ` + strings.Join(cond, " AND ")
	}
	written, e := s.conn.Query(query+` RETURNING 1`, args...)
	if e == nil && len(written.Rows) == 0 {
		return errors.New("запись уже удалена")
	}
	if e == nil {
		s.audit(action + " " + table + " by " + s.username)
	}
	return e
}
func (s *Service) reportSQL(name string) (string, error) {
	if e := s.ensure(); e != nil {
		return "", e
	}
	id, ok := reportMenu[name]
	if !ok {
		return "", errors.New("неизвестный документ")
	}
	yes, e := s.permitted(id, "read")
	if e != nil {
		return "", e
	}
	if !yes {
		return "", errors.New("документ запрещён для роли")
	}
	m, e := s.module("documents")
	if e != nil {
		return "", e
	}
	cfg, e := m.Invoke(map[string]any{"action": "report", "name": name})
	if e != nil {
		return "", e
	}
	return as(cfg["sql"]), nil
}

func (s *Service) ReportSQL(name string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.reportSQL(name)
}

func (s *Service) RunReport(name string) (QueryResponse, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sql, e := s.reportSQL(name)
	if e != nil {
		return QueryResponse{}, e
	}
	r, e := s.conn.ReadOnly(sql)
	if e != nil {
		return QueryResponse{}, e
	}
	return QueryResponse{r.Columns, r.Rows, len(r.Rows)}, nil
}

func (s *Service) RunSQL(query string) (QueryResponse, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.ensure(); e != nil {
		return QueryResponse{}, e
	}
	yes, e := s.permitted(80, "read")
	if e != nil {
		return QueryResponse{}, e
	}
	if !yes {
		return QueryResponse{}, errors.New("конструктор запросов недоступен")
	}
	q := strings.TrimSpace(query)
	if len(q) > 20000 || !readQuery.MatchString(q) || strings.ContainsRune(q, 0) {
		return QueryResponse{}, errors.New("введите один запрос SELECT длиной до 20 000 байт. Допускается WITH, завершающийся SELECT")
	}
	// Keep settings and locks from user-entered SELECT expressions off the app session.
	conn, e := db.Open(s.host, s.port, s.name, s.username, s.password, s.ssl)
	if e != nil {
		return QueryResponse{}, e
	}
	defer conn.Close()
	role, e := connectionRole(conn)
	if e != nil {
		return QueryResponse{}, e
	}
	if role != s.role {
		return QueryResponse{}, errors.New("роль пользователя изменилась. Выйдите из профиля и войдите снова")
	}
	r, e := conn.SelectOnly(q)
	if e != nil {
		s.audit("SQL error user=" + s.username)
		return QueryResponse{}, e
	}
	return QueryResponse{r.Columns, r.Rows, len(r.Rows)}, nil
}
func (s *Service) Analytics(start, end string) (Dashboard, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.ensure(); e != nil {
		return Dashboard{}, e
	}
	yes, e := s.permitted(86, "read")
	if e != nil {
		return Dashboard{}, e
	}
	if !yes {
		return Dashboard{}, errors.New("аналитика недоступна для этой роли")
	}
	for _, v := range []string{start, end} {
		if v != "" {
			if !dates.MatchString(v) {
				return Dashboard{}, errors.New("формат даты должен быть YYYY-MM-DD")
			}
			if _, e := time.Parse("2006-01-02", v); e != nil {
				return Dashboard{}, e
			}
		}
	}
	if start != "" && end != "" && start > end {
		return Dashboard{}, errors.New("начало периода позже конца")
	}
	m, e := s.module("analytics")
	if e != nil {
		return Dashboard{}, e
	}
	names := []string{"formats", "cities", "schedule", "popular", "scores", "priorities"}
	charts := []Chart{}
	for _, name := range names {
		spec, e := m.Invoke(map[string]any{"action": "chart", "name": name})
		if e != nil {
			return Dashboard{}, e
		}
		isDated, safe := spec["dated"].(bool)
		if !safe {
			return Dashboard{}, errors.New("неверная спецификация графика")
		}
		args := []any{}
		if isDated {
			var a, b any
			if start != "" {
				a = start
			}
			if end != "" {
				b = end
			}
			args = []any{a, b}
		}
		r, e := s.conn.ReadOnly(as(spec["sql"]), args...)
		if e != nil {
			return Dashboard{}, fmt.Errorf("график %s: %w", name, e)
		}
		ch := Chart{Key: name, Title: as(spec["title"]), Kind: as(spec["kind"]), Dated: isDated, Labels: []string{}, Values: []float64{}}
		for _, row := range r.Rows {
			label := as(row["label"])
			v, err := strconv.ParseFloat(as(row["value"]), 64)
			if label == "" || err != nil || math.IsNaN(v) || math.IsInf(v, 0) || v < 0 {
				return Dashboard{}, fmt.Errorf("график %s содержит недопустимое значение", ch.Title)
			}
			ch.Labels = append(ch.Labels, label)
			ch.Values = append(ch.Values, v)
		}
		charts = append(charts, ch)
	}
	return Dashboard{Charts: charts, Updated: time.Now().Format(time.RFC3339)}, nil
}
func (s *Service) passwordPolicy(pass string) error {
	if len([]rune(pass)) > 128 || strings.ContainsRune(pass, 0) {
		return errors.New("пароль должен содержать до 128 символов без управляющего символа NUL")
	}
	mod, e := s.module("utilities")
	if e != nil {
		return e
	}
	_, e = mod.Invoke(map[string]any{"action": "check-password", "newPassword": pass})
	return e
}

func (s *Service) ChangePassword(old, newPass string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.ensure(); e != nil {
		return e
	}
	if old == "" || len([]rune(newPass)) < 10 {
		return errors.New("введите старый пароль; новый должен быть не короче 10 символов")
	}
	if e := s.passwordPolicy(newPass); e != nil {
		return e
	}
	c, e := db.Open(s.host, s.port, s.name, s.username, old, s.ssl)
	if e != nil {
		return errors.New("старый пароль не подтверждён")
	}
	defer c.Close()
	if e = c.Exec("SET password_encryption = 'scram-sha-256'"); e != nil {
		return e
	}
	// format(%I, %L) on PostgreSQL quotes both the role identifier and password.
	row, e := c.Query(`SELECT format('ALTER ROLE %I PASSWORD %L',current_user,$1::text) AS statement`, newPass)
	if e != nil {
		return e
	}
	e = c.Exec(as(row.Rows[0]["statement"]))
	if e != nil {
		return errors.New("не удалось изменить пароль PostgreSQL")
	}
	s.password = newPass
	s.audit("password change user=" + s.username)
	return nil
}
func (s *Service) ExportCSV(columns []string, rows []map[string]any) ([]byte, error) {
	if len(columns) > 100 || len(rows) > maxExportRows {
		return nil, errors.New("слишком большой экспорт")
	}
	var sb strings.Builder
	sb.WriteString("\ufeff")
	w := csv.NewWriter(&sb)
	w.Comma = ';'
	head := make([]string, len(columns))
	for i, key := range columns {
		head[i] = csvCell(key)
	}
	if e := w.Write(head); e != nil {
		return nil, e
	}
	for _, r := range rows {
		record := []string{}
		for _, key := range columns {
			record = append(record, csvCell(as(r[key])))
		}
		if e := w.Write(record); e != nil {
			return nil, e
		}
	}
	w.Flush()
	return []byte(sb.String()), w.Error()
}
func csvCell(v string) string {
	trimmed := strings.TrimLeft(v, " \r\n\t")
	if (trimmed != "" && strings.ContainsAny(trimmed[:1], "=+-@")) ||
		strings.HasPrefix(v, "\t") || strings.HasPrefix(v, "\r") || strings.HasPrefix(v, "\n") {
		return "'" + v
	}
	return v
}

func Marshal(v any) string        { b, _ := json.MarshalIndent(v, "", "  "); return string(b) }
func Entities() map[string]string { return entities }
