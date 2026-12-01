package db

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/url"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var ErrCredentials = errors.New("неверный логин или пароль")
var ErrDisconnected = errors.New("соединение с PostgreSQL прервано. Проверьте результат операции и при необходимости повторите её")

type Conn struct{ conn *pgx.Conn }

type Result struct {
	Columns []string         `json:"columns"`
	Rows    []map[string]any `json:"rows"`
}

func Open(host, port, name, user, pass, sslmode string) (*Conn, error) {
	if strings.TrimSpace(user) == "" {
		return nil, errors.New("введите логин")
	}
	if pass == "" || strings.ContainsRune(pass, 0) {
		return nil, errors.New("введите корректный пароль")
	}
	if host == "" {
		host = "127.0.0.1"
	}
	if port == "" {
		port = "5432"
	}
	if name == "" {
		name = "career_event_db"
	}
	if sslmode == "" {
		sslmode = "prefer"
	}
	query := url.Values{"sslmode": {sslmode}, "connect_timeout": {"5"}, "application_name": {"career-event"}}
	dsn := url.URL{Scheme: "postgres", Host: net.JoinHostPort(host, port), Path: "/" + name, User: url.UserPassword(user, pass), RawQuery: query.Encode()}
	cfg, err := pgx.ParseConfig(dsn.String())
	if err != nil {
		return nil, errors.New("некорректные параметры PostgreSQL")
	}
	// Use the extended protocol even for parameterless user queries.
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		var pg *pgconn.PgError
		if errors.As(err, &pg) {
			switch pg.Code {
			case "28P01":
				return nil, ErrCredentials
			case "3D000":
				return nil, errors.New("база данных «Профориентационные мероприятия» не найдена")
			case "42501", "28000":
				return nil, errors.New("PostgreSQL запрещает подключение для этой учётной записи")
			default:
				return nil, fmt.Errorf("PostgreSQL отклонил подключение (SQLSTATE %s)", pg.Code)
			}
		}
		return nil, errors.New("нет соединения с PostgreSQL: проверьте запуск сервера и параметры подключения")
	}
	return &Conn{conn}, nil
}

func (c *Conn) Ping() error {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	return c.conn.Ping(ctx)
}

func (c *Conn) Close() {
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	_ = c.conn.Close(ctx)
}

func (c *Conn) Query(sql string, args ...any) (Result, error) {
	return c.query(0, sql, args...)
}

func (c *Conn) query(limit int, sql string, args ...any) (Result, error) {
	out := Result{Columns: []string{}, Rows: []map[string]any{}}
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	params := make([][]byte, len(args))
	for i, v := range args {
		if v != nil {
			params[i] = []byte(fmt.Sprint(v))
		}
	}
	reader := c.conn.PgConn().ExecParams(ctx, sql, params, nil, nil, nil)
	defer reader.Close()
	used := make(map[string]bool)
	readColumns := func() {
		for _, field := range reader.FieldDescriptions() {
			key := field.Name
			for i := 2; used[key]; i++ {
				key = fmt.Sprintf("%s_%d", field.Name, i)
			}
			used[key] = true
			out.Columns = append(out.Columns, key)
		}
	}
	for reader.NextRow() {
		if len(out.Columns) == 0 {
			readColumns()
		}
		if limit > 0 && len(out.Rows) >= limit {
			return Result{}, fmt.Errorf("результат превышает %d строк, уточните запрос", limit)
		}
		row := make(map[string]any, len(out.Columns))
		for i, key := range out.Columns {
			row[key] = nil
			if raw := reader.Values()[i]; raw != nil {
				row[key] = string(raw)
			}
		}
		out.Rows = append(out.Rows, row)
	}
	if len(out.Columns) == 0 {
		readColumns()
	}
	_, err := reader.Close()
	if err != nil && c.conn.IsClosed() {
		return Result{}, ErrDisconnected
	}
	return out, err
}

func (c *Conn) Exec(sql string, args ...any) error {
	_, err := c.Query(sql, args...)
	return err
}

func Quote(s string) string { return `"` + strings.ReplaceAll(s, `"`, `""`) + `"` }

const reportLimit = 5000

func (c *Conn) ReadOnly(sql string, args ...any) (Result, error) {
	return c.inReadOnlyTransaction(func() (Result, error) {
		return c.query(reportLimit, sql, args...)
	})
}

// SelectOnly lets PostgreSQL validate that the input can be used as a SELECT.
// ExecParams enforces a single statement, including when declaring the cursor.
func (c *Conn) SelectOnly(sql string) (Result, error) {
	return c.inReadOnlyTransaction(func() (Result, error) {
		if err := c.Exec("DECLARE career_query NO SCROLL CURSOR WITHOUT HOLD FOR \n" + sql); err != nil {
			return Result{}, err
		}
		return c.query(reportLimit, fmt.Sprintf("FETCH FORWARD %d FROM career_query", reportLimit+1))
	})
}

func (c *Conn) inReadOnlyTransaction(run func() (Result, error)) (Result, error) {
	if err := c.Exec("BEGIN READ ONLY"); err != nil {
		return Result{}, err
	}
	defer func() {
		if err := c.Exec("ROLLBACK"); err != nil {
			c.Close()
		}
	}()
	if err := c.Exec("SET LOCAL statement_timeout = '5s'"); err != nil {
		return Result{}, err
	}
	return run()
}
