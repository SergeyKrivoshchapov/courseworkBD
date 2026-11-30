package service

import (
	"careerapp/internal/db"
	"errors"
	"fmt"
	"strconv"
	"strings"
)

type TableQuery struct {
	Search  string        `json:"search"`
	Filters []TableFilter `json:"filters"`
	Sort    []TableSort   `json:"sort"`
}

type TableFilter struct {
	Column   string `json:"column"`
	Operator string `json:"operator"`
	Value    string `json:"value"`
}

type TableSort struct {
	Column     string `json:"column"`
	Descending bool   `json:"descending"`
}

const maxExportRows = 50000

func (s *Service) Read(table, search, sortCol string, desc bool, limit, offset int) (QueryResponse, error) {
	query := TableQuery{Search: search}
	if sortCol != "" {
		query.Sort = []TableSort{{Column: sortCol, Descending: desc}}
	}
	return s.ReadTable(table, query, limit, offset)
}

func (s *Service) ReadTable(table string, query TableQuery, limit, offset int) (QueryResponse, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if limit < 1 || limit > 200 {
		limit = 100
	}
	return s.readTable(table, query, limit, max(0, offset), true)
}

func (s *Service) ExportTable(table string, query TableQuery, format string) ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	result, err := s.readTable(table, query, maxExportRows+1, 0, false)
	if err != nil {
		return nil, err
	}
	return s.ExportSpreadsheet(format, result.Columns, result.Rows)
}

type queryColumn struct {
	raw   string
	label string
	kind  string
}

var comparisonOperator = map[string]string{
	"eq": "=", "ne": "<>", "gt": ">", "gte": ">=", "lt": "<", "lte": "<=",
}

func filterExpression(column queryColumn, filter TableFilter, parameter string) (string, bool, error) {
	switch filter.Operator {
	case "empty":
		return column.raw + " IS NULL", false, nil
	case "not_empty":
		return column.raw + " IS NOT NULL", false, nil
	case "contains", "not_contains":
		field := column.raw + "::text"
		if column.label != column.raw {
			field = "(" + column.label + ")::text"
		}
		op := ">0"
		if filter.Operator == "not_contains" {
			op = "=0"
		}
		return "strpos(lower(" + field + "),lower(" + parameter + "))" + op, true, nil
	default:
		op, ok := comparisonOperator[filter.Operator]
		if !ok {
			return "", false, errors.New("неизвестный оператор фильтра")
		}
		if strings.HasPrefix(column.kind, "character") || column.kind == "text" {
			return "lower(" + column.raw + ") " + op + " lower(" + parameter + ")", true, nil
		}
		return column.raw + " " + op + " " + parameter, true, nil
	}
}

func (s *Service) readTable(table string, query TableQuery, limit, offset int, includeTotal bool) (QueryResponse, error) {
	if err := s.checkTable(table, "read"); err != nil {
		return QueryResponse{}, err
	}
	cols, err := s.columns(table)
	if err != nil {
		return QueryResponse{}, err
	}
	if len(cols) == 0 {
		return QueryResponse{}, errors.New("таблица не содержит полей")
	}
	if len(query.Filters) > 30 || len(query.Sort) > len(cols) {
		return QueryResponse{}, errors.New("слишком много условий фильтрации или сортировки")
	}

	from := " FROM public." + db.Quote(table) + " t"
	fields := make(map[string]queryColumn, len(cols))
	var comparisons, primary []string
	for i, c := range cols {
		raw := "t." + db.Quote(c.Name)
		field := queryColumn{raw: raw, label: raw, kind: c.Type}
		if c.Primary {
			primary = append(primary, raw)
		}
		comparisons = append(comparisons, raw+"::text")
		if c.Foreign != "" {
			check, err := s.conn.Query(`SELECT has_table_privilege(current_user,$1,'SELECT') AS allowed`, "public."+c.Foreign)
			if err != nil {
				return QueryResponse{}, err
			}
			if boolval(check.Rows[0]["allowed"]) {
				alias := "f" + strconv.Itoa(i)
				from += " LEFT JOIN public." + db.Quote(c.Foreign) + " " + alias + " ON " + alias + ".id=" + raw
				field.label = labelSQL(c.Foreign, alias)
				comparisons = append(comparisons, "("+field.label+")::text")
			}
		}
		fields[c.Name] = field
	}

	var conditions []string
	args := make([]any, 0, 1+len(query.Filters))
	if query.Search != "" {
		searches := make([]string, 0, len(comparisons))
		for _, expr := range comparisons {
			searches = append(searches, "strpos(lower("+expr+"),lower($1))>0")
		}
		conditions = append(conditions, "("+strings.Join(searches, " OR ")+")")
		args = append(args, query.Search)
	}
	for _, filter := range query.Filters {
		field, ok := fields[filter.Column]
		if !ok {
			return QueryResponse{}, fmt.Errorf("неизвестный столбец фильтра %q", filter.Column)
		}
		condition, usesValue, err := filterExpression(field, filter, "$"+strconv.Itoa(len(args)+1))
		if err != nil {
			return QueryResponse{}, err
		}
		conditions = append(conditions, condition)
		if usesValue {
			args = append(args, filter.Value)
		}
	}
	where := ""
	if len(conditions) > 0 {
		where = " WHERE " + strings.Join(conditions, " AND ")
	}

	orderBy := make([]string, 0, len(query.Sort)+len(primary)+1)
	for _, sort := range query.Sort {
		field, ok := fields[sort.Column]
		if !ok {
			continue
		}
		order := " ASC"
		if sort.Descending {
			order = " DESC"
		}
		orderBy = append(orderBy, field.label+order+" NULLS LAST")
	}
	if len(orderBy) == 0 {
		orderBy = append(orderBy, fields[cols[0].Name].raw)
	}
	orderBy = append(orderBy, primary...)
	sql := `SELECT t.*` + from + where + ` ORDER BY ` + strings.Join(orderBy, ",") +
		` LIMIT ` + strconv.Itoa(limit) + ` OFFSET ` + strconv.Itoa(offset)
	result, err := s.conn.Query(sql, args...)
	if err != nil {
		return QueryResponse{}, err
	}
	total := len(result.Rows)
	if includeTotal {
		count, err := s.conn.Query(`SELECT count(*) AS n`+from+where, args...)
		if err != nil {
			return QueryResponse{}, err
		}
		total = intval(count.Rows[0]["n"])
	}
	return QueryResponse{result.Columns, result.Rows, total}, nil
}
