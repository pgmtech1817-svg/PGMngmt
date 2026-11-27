package com.supportportal.pg.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.supportportal.pg.model.PgDocument;

public interface PgDocumentRepository extends JpaRepository<PgDocument, Long> {
    List<PgDocument> findByPgIdOrderByCreatedAtAsc(Long pgId);
}
