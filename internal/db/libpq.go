package db

/*
#cgo pkg-config: libpq
#include <stdlib.h>
#include <libpq-fe.h>
static PGconn* open_conn(const char *host, const char *port, const char *dbname, const char *user, const char *password, const char *sslmode) {
 const char *keys[] = {"host","port","dbname","user","password","sslmode",NULL};
 const char *vals[] = {host,port,dbname,user,password,sslmode,NULL};
 return PQconnectdbParams(keys,vals,0);
}
*/
import "C"
import (
	"errors"
	"fmt"
	"runtime"
	"strings"
	"sync"
	"unsafe"
)

type Conn struct {
	mu  sync.Mutex
	ptr *C.PGconn
}
type Result struct {
	Columns []string         `json:"columns"`
	Rows    []map[string]any `json:"rows"`
}

func Open(host, port, name, user, pass, sslmode string) (*Conn, error) {
	if strings.TrimSpace(user) == "" || pass == "" {
		return nil, errors.New("введите логин и пароль")
	}
	if port == "" {
		port = "5432"
	}
	if name == "" {
		name = "career_event_db"
	}
	if host == "" {
		host = "127.0.0.1"
	}
	if sslmode == "" {
		sslmode = "prefer"
	}
	args := []string{host, port, name, user, pass, sslmode}
	cs := make([]*C.char, 6)
	for i, s := range args {
		cs[i] = C.CString(s)
	}
	p := C.open_conn(cs[0], cs[1], cs[2], cs[3], cs[4], cs[5])
	for _, v := range cs {
		C.free(unsafe.Pointer(v))
	}
	if p == nil {
		return nil, errors.New("невозможно создать подключение PostgreSQL")
	}
	if C.PQstatus(p) != C.CONNECTION_OK {
		err := strings.TrimSpace(C.GoString(C.PQerrorMessage(p)))
		C.PQfinish(p)
		return nil, fmt.Errorf("подключение PostgreSQL: %s", err)
	}
	c := &Conn{ptr: p}
	runtime.SetFinalizer(c, func(c *Conn) { c.Close() })
	return c, nil
}
func (c *Conn) Close() {
	if c == nil {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.ptr != nil {
		C.PQfinish(c.ptr)
		c.ptr = nil
	}
}
func (c *Conn) Query(sql string, args ...any) (Result, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	out := Result{Columns: []string{}, Rows: []map[string]any{}}
	if c.ptr == nil {
		return out, errors.New("нет активного подключения")
	}
	q := C.CString(sql)
	defer C.free(unsafe.Pointer(q))
	vals := make([]*C.char, len(args))
	for i, v := range args {
		if v != nil {
			vals[i] = C.CString(fmt.Sprint(v))
			defer C.free(unsafe.Pointer(vals[i]))
		}
	}
	var vp **C.char
	if len(vals) > 0 {
		vp = (**C.char)(unsafe.Pointer(&vals[0]))
	}
	r := C.PQexecParams(c.ptr, q, C.int(len(args)), nil, vp, nil, nil, 0)
	if r == nil {
		return out, errors.New(strings.TrimSpace(C.GoString(C.PQerrorMessage(c.ptr))))
	}
	defer C.PQclear(r)
	status := C.PQresultStatus(r)
	if status != C.PGRES_TUPLES_OK && status != C.PGRES_COMMAND_OK {
		return out, errors.New(strings.TrimSpace(C.GoString(C.PQresultErrorMessage(r))))
	}
	if status == C.PGRES_COMMAND_OK {
		return out, nil
	}
	n := int(C.PQnfields(r))
	for j := 0; j < n; j++ {
		out.Columns = append(out.Columns, C.GoString(C.PQfname(r, C.int(j))))
	}
	nr := int(C.PQntuples(r))
	for i := 0; i < nr; i++ {
		row := map[string]any{}
		for j, k := range out.Columns {
			if C.PQgetisnull(r, C.int(i), C.int(j)) != 0 {
				row[k] = nil
			} else {
				row[k] = C.GoString(C.PQgetvalue(r, C.int(i), C.int(j)))
			}
		}
		out.Rows = append(out.Rows, row)
	}
	return out, nil
}
func (c *Conn) Exec(sql string, args ...any) error { _, err := c.Query(sql, args...); return err }
func Quote(s string) string                        { return `"` + strings.ReplaceAll(s, `"`, `""`) + `"` }
func (c *Conn) ReadOnly(sql string, args ...any) (Result, error) {
	if err := c.Exec("BEGIN TRANSACTION READ ONLY"); err != nil {
		return Result{}, err
	}
	defer c.Exec("ROLLBACK")
	if err := c.Exec("SET LOCAL statement_timeout = '5s'"); err != nil {
		return Result{}, err
	}
	return c.Query(sql, args...)
}
