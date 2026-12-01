package service

import (
	"careerapp/internal/db"
	"errors"
	"fmt"
	"regexp"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
)

const authProbeUser = "career_auth_probe"
const authProbePassword = "career-event-login-lookup"

var registrationLogin = regexp.MustCompile(`^[a-z][a-z0-9_]{2,30}$`)
var passwordVerifier = regexp.MustCompile(`^(SCRAM-SHA-256\$|md5[0-9a-f]{32}$)`)

func (s *Service) Register(host, port, database, ssl, user, password, role, approver, approvalPassword string) error {
	if !registrationLogin.MatchString(user) || strings.HasPrefix(user, "pg_") {
		return errors.New("логин: от 3 до 31 символа, начните с латинской буквы, используйте строчные латинские буквы, цифры и подчёркивания")
	}
	switch role {
	case "manager", "coordinator", "registrar", "volunteer", "teacher", "reader", "administrator":
		if strings.TrimSpace(approver) == "" || approvalPassword == "" {
			return errors.New("введите логин и пароль сотрудника, подтверждающего роль")
		}
	default:
		return errors.New("выберите допустимую роль")
	}

	if passwordVerifier.MatchString(password) {
		return errors.New("введите обычный пароль")
	}
	s.mu.Lock()
	err := s.passwordPolicy(password)
	s.mu.Unlock()
	if err != nil {
		return err
	}

	conn, err := db.Open(host, port, database, approver, approvalPassword, ssl)
	if err != nil {
		if errors.Is(err, db.ErrCredentials) {
			return errors.New("неверный логин или пароль подтверждающего сотрудника")
		}
		return err
	}
	defer conn.Close()

	err = conn.Exec("SELECT app_auth.register_account($1, $2, $3)", user, password, role)
	if err == nil {
		s.audit(fmt.Sprintf("registration user=%q role=%q", user, role))
		return nil
	}
	s.audit(fmt.Sprintf("registration rejected user=%q role=%q", user, role))
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		switch pg.Code {
		case "23505":
			return errors.New("логин уже занят")
		case "42501":
			return errors.New("у подтверждающего сотрудника нет права назначить эту роль")
		case "22023":
			return errors.New("проверьте логин, пароль и роль")
		}
	}
	return errors.New("регистрация не выполнена: проверьте доступность и настройку базы")
}
