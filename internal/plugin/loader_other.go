//go:build !linux && !windows

package plugin

import "fmt"

type Module struct{}

func Load(path string) (*Module, error) {
	return nil, fmt.Errorf("динамические библиотеки на этой ОС пока не поддерживаются")
}
func (m *Module) Invoke(any) (map[string]any, error) {
	return nil, fmt.Errorf("не поддерживается")
}
