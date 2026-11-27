package com.supportportal.pg.repository;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.supportportal.pg.model.PgRoom;
public interface PgRoomRepository extends JpaRepository<PgRoom, Long> {
    List<PgRoom> findByPgIdOrderByRoomNumberAsc(Long pgId);
    void deleteByPgId(Long pgId);
}
