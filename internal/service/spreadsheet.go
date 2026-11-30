package service

import "errors"

func (s *Service) ExportSpreadsheet(format string, columns []string, rows []map[string]any) ([]byte, error) {
	if format != "csv" {
		return nil, errors.New("доступен только экспорт CSV")
	}
	return s.ExportCSV(columns, rows)
}
