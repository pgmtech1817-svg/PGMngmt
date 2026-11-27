CREATE TABLE IF NOT EXISTS pgs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  address VARCHAR(500),
  description VARCHAR(2000),
  latitude DOUBLE,
  longitude DOUBLE,
  google_map_link VARCHAR(500),
  rating DOUBLE DEFAULT 0,
  review_count INT DEFAULT 0,
  total_beds INT DEFAULT 0,
  available_beds INT DEFAULT 0,
  owner_id BIGINT,
  single_rooms INT DEFAULT 0,
  double_rooms INT DEFAULT 0,
  triple_rooms INT DEFAULT 0,
  room_sharing_counts TEXT,
  room_sharing_rates TEXT,
  single_bed_rate DOUBLE,
  double_sharing_rate DOUBLE,
  triple_sharing_rate DOUBLE,
  shared_rate DOUBLE,
  facilities VARCHAR(4000),
  image_urls VARCHAR(8000),
  approved BOOLEAN DEFAULT FALSE,
  review_comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

SET @review_comment_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'pgs'
    AND column_name = 'review_comment'
);
SET @add_review_comment = IF(
  @review_comment_exists = 0,
  'ALTER TABLE pgs ADD COLUMN review_comment TEXT',
  'SELECT 1'
);
PREPARE stmt_review_comment FROM @add_review_comment;
EXECUTE stmt_review_comment;
DEALLOCATE PREPARE stmt_review_comment;

CREATE TABLE IF NOT EXISTS pg_documents (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  pg_id BIGINT NOT NULL,
  document_type VARCHAR(64) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  content_type VARCHAR(150),
  file_size BIGINT NOT NULL,
  content LONGBLOB NOT NULL,
  approved BOOLEAN DEFAULT FALSE,
  review_comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pg_documents_pg FOREIGN KEY (pg_id) REFERENCES pgs(id) ON DELETE CASCADE,
  INDEX idx_pg_documents_pg (pg_id)
);

ALTER TABLE pg_documents MODIFY COLUMN content LONGBLOB NOT NULL;

SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN owner_id BIGINT', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'owner_id'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;
SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN single_rooms INT DEFAULT 0', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'single_rooms'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;
SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN double_rooms INT DEFAULT 0', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'double_rooms'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;
SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN triple_rooms INT DEFAULT 0', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'triple_rooms'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;
SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN triple_sharing_rate DOUBLE', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'triple_sharing_rate'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;
SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN room_sharing_counts TEXT', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'room_sharing_counts'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;
SET @pg_column_sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pgs ADD COLUMN room_sharing_rates TEXT', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pgs' AND column_name = 'room_sharing_rates'
);
PREPARE stmt_pg_column FROM @pg_column_sql; EXECUTE stmt_pg_column; DEALLOCATE PREPARE stmt_pg_column;

SET @idx_pgs_lat_lng_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'pgs'
    AND index_name = 'idx_pgs_lat_lng'
);
SET @create_idx_pgs_lat_lng = IF(
  @idx_pgs_lat_lng_exists = 0,
  'CREATE INDEX idx_pgs_lat_lng ON pgs(latitude, longitude)',
  'SELECT 1'
);
PREPARE stmt_pgs_lat_lng FROM @create_idx_pgs_lat_lng;
EXECUTE stmt_pgs_lat_lng;
DEALLOCATE PREPARE stmt_pgs_lat_lng;

SET @idx_pgs_name_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'pgs'
    AND index_name = 'uk_pgs_name'
);
SET @create_idx_pgs_name = IF(
  @idx_pgs_name_exists = 0,
  'CREATE UNIQUE INDEX uk_pgs_name ON pgs(name)',
  'SELECT 1'
);
PREPARE stmt_pgs_name FROM @create_idx_pgs_name;
EXECUTE stmt_pgs_name;
DEALLOCATE PREPARE stmt_pgs_name;

CREATE TABLE IF NOT EXISTS pg_rooms (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  pg_id BIGINT NOT NULL,
  room_number VARCHAR(32) NOT NULL,
  floor_name VARCHAR(64) NOT NULL DEFAULT 'Ground Floor',
  sharing_type VARCHAR(32) NOT NULL,
  capacity INT NOT NULL,
  CONSTRAINT fk_pg_rooms_pg FOREIGN KEY (pg_id) REFERENCES pgs(id) ON DELETE CASCADE,
  UNIQUE KEY uk_pg_room_number (pg_id, room_number),
  INDEX idx_pg_rooms_pg (pg_id)
);

SET @pg_room_floor_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'pg_rooms'
    AND column_name = 'floor_name'
);
SET @add_pg_room_floor = IF(
  @pg_room_floor_exists = 0,
  'ALTER TABLE pg_rooms ADD COLUMN floor_name VARCHAR(64) NOT NULL DEFAULT ''Ground Floor''',
  'SELECT 1'
);
PREPARE stmt_pg_room_floor FROM @add_pg_room_floor;
EXECUTE stmt_pg_room_floor;
DEALLOCATE PREPARE stmt_pg_room_floor;

CREATE TABLE IF NOT EXISTS pg_beds (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  pg_id BIGINT NOT NULL,
  room_id BIGINT NOT NULL,
  bed_number INT NOT NULL,
  bed_type VARCHAR(16) NOT NULL DEFAULT 'LOWER',
  status VARCHAR(16) NOT NULL DEFAULT 'VACANT',
  occupancy_source VARCHAR(32),
  occupant_name VARCHAR(255),
  occupant_email VARCHAR(255),
  occupant_phone VARCHAR(64),
  occupied_at TIMESTAMP NULL,
  CONSTRAINT fk_pg_beds_pg FOREIGN KEY (pg_id) REFERENCES pgs(id) ON DELETE CASCADE,
  CONSTRAINT fk_pg_beds_room FOREIGN KEY (room_id) REFERENCES pg_rooms(id) ON DELETE CASCADE,
  UNIQUE KEY uk_pg_bed_number (room_id, bed_number),
  INDEX idx_pg_beds_pg (pg_id)
);
