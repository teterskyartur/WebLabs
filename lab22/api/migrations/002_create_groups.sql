-- Миграция 002: создание таблицы групп и стартовых данных
CREATE TABLE IF NOT EXISTS `groups` (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `groups` (name) VALUES ('478'), ('479'), ('480');

-- DOWN
DROP TABLE IF EXISTS `groups`;
