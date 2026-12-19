package com.startupbridge.repository;

import com.startupbridge.entity.MessageAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface MessageAttachmentRepository extends JpaRepository<MessageAttachment, Long> {

    Optional<MessageAttachment> findByRoom_IdAndFileName(Long roomId, String fileName);

    Optional<MessageAttachment> findByMessage_Id(Long messageId);

    @Query("select a from MessageAttachment a join fetch a.message m where a.room.id = :roomId and a.fileName = :fileName")
    Optional<MessageAttachment> findForDownload(@Param("roomId") Long roomId, @Param("fileName") String fileName);

    void deleteByMessage_Id(Long messageId);

    void deleteByRoom_Id(Long roomId);
}
