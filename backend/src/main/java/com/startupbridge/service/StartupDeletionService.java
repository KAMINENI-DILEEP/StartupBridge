package com.startupbridge.service;

import com.startupbridge.entity.Conversation;
import com.startupbridge.entity.InvestmentRequest;
import com.startupbridge.entity.Message;
import com.startupbridge.entity.Startup;
import com.startupbridge.repository.ConversationDeletionRepository;
import com.startupbridge.repository.ConversationRepository;
import com.startupbridge.repository.DocumentRepository;
import com.startupbridge.repository.FollowRepository;
import com.startupbridge.repository.InvestmentRequestRepository;
import com.startupbridge.repository.MessageAttachmentRepository;
import com.startupbridge.repository.MessageReactionRepository;
import com.startupbridge.repository.MessageRepository;
import com.startupbridge.repository.MilestoneRepository;
import com.startupbridge.repository.PinnedMessageRepository;
import com.startupbridge.repository.ReportMessageRepository;
import com.startupbridge.repository.RoomPreferenceRepository;
import com.startupbridge.repository.SavedMessageRepository;
import com.startupbridge.repository.StartupRepository;
import com.startupbridge.repository.StartupUpdateRepository;
import com.startupbridge.repository.TeamMemberRepository;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Comparator;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Removes a startup and every record that references it, in FK-safe order.
 * Ownership/status rules are enforced by callers (controller layer).
 */
@Service
public class StartupDeletionService {

    private static final Logger log = LoggerFactory.getLogger(StartupDeletionService.class);

    private final TeamMemberRepository teams;
    private final StartupUpdateRepository updates;
    private final MilestoneRepository milestones;
    private final DocumentRepository docs;
    private final InvestmentRequestRepository requests;
    private final FollowRepository follows;
    private final ConversationRepository conversations;
    private final MessageRepository messages;
    private final MessageAttachmentRepository attachments;
    private final MessageReactionRepository reactions;
    private final PinnedMessageRepository pins;
    private final SavedMessageRepository saved;
    private final ReportMessageRepository reportMessages;
    private final ConversationDeletionRepository conversationDeletions;
    private final RoomPreferenceRepository roomPreferences;
    private final StartupRepository startups;
    private final JdbcTemplate jdbc;

    public StartupDeletionService(
            TeamMemberRepository teams,
            StartupUpdateRepository updates,
            MilestoneRepository milestones,
            DocumentRepository docs,
            InvestmentRequestRepository requests,
            FollowRepository follows,
            ConversationRepository conversations,
            MessageRepository messages,
            MessageAttachmentRepository attachments,
            MessageReactionRepository reactions,
            PinnedMessageRepository pins,
            SavedMessageRepository saved,
            ReportMessageRepository reportMessages,
            ConversationDeletionRepository conversationDeletions,
            RoomPreferenceRepository roomPreferences,
            StartupRepository startups,
            JdbcTemplate jdbc) {
        this.teams = teams;
        this.updates = updates;
        this.milestones = milestones;
        this.docs = docs;
        this.requests = requests;
        this.follows = follows;
        this.conversations = conversations;
        this.messages = messages;
        this.attachments = attachments;
        this.reactions = reactions;
        this.pins = pins;
        this.saved = saved;
        this.reportMessages = reportMessages;
        this.conversationDeletions = conversationDeletions;
        this.roomPreferences = roomPreferences;
        this.startups = startups;
        this.jdbc = jdbc;
    }

    @Transactional
    public void deleteStartup(Startup s) {
        Long id = s.getId();

        teams.deleteAll(teams.findByStartup(s));
        updates.deleteAll(updates.findByStartupOrderByCreatedAtDesc(s));
        milestones.deleteAll(milestones.findByStartupOrderBySortOrderAsc(s));
        docs.deleteAll(docs.findByStartupSafe(s));
        follows.deleteAll(follows.findByStartup(s));
        // Older candidate schemas may still have foreign keys from retired records.
        if(jdbc.queryForObject("select count(*) from information_schema.tables where table_schema=database() and table_name='meetings'",Integer.class)>0)
            jdbc.update("delete from meetings where startup_id=?",s.getId());

        deleteLegacyMatchingRows(s);

        for (InvestmentRequest req : requests.findByStartup(s)) {
            conversations.findByRequest(req).ifPresent(room -> deleteConversation(room));
            requests.delete(req);
        }

        for (Conversation room : conversations.findByStartup(s)) {
            deleteConversation(room);
        }

        startups.delete(s);
        log.info("Deleted startup id={} name={}", id, s.getName());

        try {
            Path dir = Paths.get("uploads", String.valueOf(id));
            if (Files.isDirectory(dir)) {
                Files.walk(dir).sorted(Comparator.reverseOrder()).forEach(p -> {
                    try {
                        Files.deleteIfExists(p);
                    } catch (Exception ignored) {
                    }
                });
            }
        } catch (Exception e) {
            log.warn("Could not remove upload directory for startup id={}: {}", id, e.getMessage());
        }
    }

    private void deleteConversation(Conversation room) {
        // Attachments reference both the room and its messages. Remove them
        // before either parent row so the FK constraints stay intact.
        attachments.deleteByRoom_Id(room.getId());
        List<Message> msgs = messages.findByRoomSafe(room);
        for (Message m : msgs) {
            reactions.deleteByMessage(m);
            pins.deleteByMessage(m);
            saved.deleteByMessage(m);
            reportMessages.deleteByMessage(m);
        }
        messages.deleteAll(msgs);
        conversationDeletions.deleteByRoom(room);
        roomPreferences.deleteByRoom(room);
        conversations.delete(room);
    }

    /**
     * Removes rows in the legacy AI matching / similarity tables that still
     * carry foreign keys to this startup.
     *
     * <p>The AI matching and similarity features were removed, so the tables are
     * no longer mapped by JPA. They are still cleared here (with plain SQL and a
     * guarded failure) so that deleting a startup never fails on a stale
     * foreign-key constraint. The tables themselves are never dropped, so no
     * unrelated data is lost.</p>
     */
    private void deleteLegacyMatchingRows(Startup s) {
        Long id = s.getId();

        if (tableExists("similar_companies") && tableExists("startup_analysis_reports")) {
            executeCleanup(
                    "DELETE FROM similar_companies WHERE report_id IN "
                            + "(SELECT id FROM startup_analysis_reports WHERE startup_id = ?)",
                    id);
        }

        if (tableExists("startup_analysis_reports")) {
            executeCleanup("DELETE FROM startup_analysis_reports WHERE startup_id = ?", id);
        }
        if (tableExists("precomputed_matches")) {
            executeCleanup("DELETE FROM precomputed_matches WHERE startup_id = ?", id);
        }
    }

    /**
     * These tables are no longer mapped by JPA and are absent on fresh
     * databases. Checking INFORMATION_SCHEMA first avoids a failed statement
     * that would mark the surrounding JPA transaction rollback-only.
     */
    private boolean tableExists(String table) {
        try {
            Integer count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.TABLES "
                            + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?",
                    Integer.class, table);
            return count != null && count > 0;
        } catch (Exception e) {
            log.debug("Could not check legacy table {}: {}", table, e.getMessage());
            return false;
        }
    }

    private void executeCleanup(String sql, Long startupId) {
        try {
            jdbc.update(sql, startupId);
        } catch (Exception e) {
            // Best-effort cleanup must never block a legitimate deletion.
            log.warn("Legacy matching cleanup skipped for [{}]: {}", sql, e.getMessage());
        }
    }
}
