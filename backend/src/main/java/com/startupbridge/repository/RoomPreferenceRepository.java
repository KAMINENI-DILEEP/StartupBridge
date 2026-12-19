package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface RoomPreferenceRepository extends JpaRepository<RoomPreference,Long>{
    Optional<RoomPreference> findByRoomAndUser(Conversation room, User u);
    List<RoomPreference> findByUserAndRoom_In(User u, Collection<Conversation> rooms);
    void deleteByRoomAndUser(Conversation room, User u);
    void deleteByRoom(Conversation room);
}