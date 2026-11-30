package service

import (
	"bytes"
	"errors"

	"github.com/xuri/excelize/v2"
)

func (s *Service) ExportSpreadsheet(format string, columns []string, rows []map[string]any) ([]byte, error) {
	switch format {
	case "csv":
		return s.ExportCSV(columns, rows)
	case "xlsx":
		return exportXLSX(columns, rows)
	default:
		return nil, errors.New("неизвестный формат экспорта")
	}
}

func exportXLSX(columns []string, rows []map[string]any) ([]byte, error) {
	if len(columns) > 100 || len(rows) > maxExportRows {
		return nil, errors.New("слишком большой экспорт")
	}
	book := excelize.NewFile()
	defer book.Close()
	sheet, err := book.NewStreamWriter("Sheet1")
	if err != nil {
		return nil, err
	}
	header := make([]interface{}, len(columns))
	for i, column := range columns {
		header[i] = column
	}
	if err := sheet.SetRow("A1", header); err != nil {
		return nil, err
	}
	for i, row := range rows {
		record := make([]interface{}, len(columns))
		for j, column := range columns {
			// String cells preserve PostgreSQL text, including IDs and leading
			// zeros, and never interpret a value as an Excel formula.
			if row[column] != nil {
				record[j] = as(row[column])
			}
		}
		address, err := excelize.CoordinatesToCellName(1, i+2)
		if err != nil {
			return nil, err
		}
		if err := sheet.SetRow(address, record); err != nil {
			return nil, err
		}
	}
	if err := sheet.Flush(); err != nil {
		return nil, err
	}
	var output bytes.Buffer
	if err := book.Write(&output); err != nil {
		return nil, err
	}
	return output.Bytes(), nil
}
