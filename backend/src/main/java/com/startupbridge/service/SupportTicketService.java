package com.startupbridge.service;

import com.startupbridge.entity.Role;
import com.startupbridge.entity.SupportMessage;
import com.startupbridge.entity.SupportTicket;
import com.startupbridge.entity.User;
import com.startupbridge.repository.SupportMessageRepository;
import com.startupbridge.repository.SupportTicketRepository;
import jakarta.mail.internet.MimeMessage;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupportTicketService {

    private static final Logger log = LoggerFactory.getLogger(SupportTicketService.class);

    private static final Set<String> VALID_STATUSES = new HashSet<>(Arrays.asList(
        "NEW",
        "OPEN",
        "IN_PROGRESS",
        "WAITING_FOR_USER",
        "RESOLVED",
        "CLOSED"
    ));

    private static final Set<String> VALID_CATEGORIES = new HashSet<>(Arrays.asList(
        "Account & Login",
        "Password / Authentication",
        "Startup",
        "Investor",
        "Messaging",
        "AI Features",
        "Technical Issue",
        "Report a Problem",
        "Other"
    ));

    private final SupportTicketRepository tickets;

    private final SupportMessageRepository messages;

    private final JavaMailSender mailSender;

    @Value("${support.email:}")
    private String supportEmail;

    @Value("${startupbridge.mail.enabled:true}")
    private boolean mailEnabled;

    @Value("${startupbridge.mail.from:}")
    private String mailFrom;

    public SupportTicketService(SupportTicketRepository tickets, SupportMessageRepository messages, JavaMailSender mailSender) {
        this.tickets = tickets;
        this.messages = messages;
        this.mailSender = mailSender;
    }

    public static Set<String> validStatuses() {
        return VALID_STATUSES;
    }

    public static Set<String> validCategories() {
        return VALID_CATEGORIES;
    }

    public String normalizeStatus(String status) {
        if (status == null) {
            return null;
        }
        String s = status.trim().toUpperCase().replace(" ", "_").replace("-", "_");
        if (s.equals("WAITING")) {
            s = "WAITING_FOR_USER";
        }
        if (s.equals("INPROGRESS") || s.equals("IN-PROGRESS")) {
            s = "IN_PROGRESS";
        }
        if (!VALID_STATUSES.contains(s)) {
            throw new IllegalArgumentException("Invalid support status: " + status);
        }
        return s;
    }

    public String normalizeCategory(String category) {
        if (category == null || category.isBlank()) {
            return "Other";
        }
        String c = category.trim();
        for (String valid : VALID_CATEGORIES) {
            if (valid.equalsIgnoreCase(c)) {
                return valid;
            }
        }
        return "Other";
    }

    public String normalizeSource(String source, Role role) {
        if(role==Role.STUDENT)return "STUDENT_PORTAL";
        if (source != null && !source.isBlank()) {
            String s = source.trim().toUpperCase();
            if (s.equals("LANDING_PAGE") || s.equals("ENTREPRENEUR_PORTAL") || s.equals("INVESTOR_PORTAL") || s.equals("ADMIN")) {
                return s;
            }
        }
        if (role == Role.ENTREPRENEUR) {
            return "ENTREPRENEUR_PORTAL";
        }
        if (role == Role.INVESTOR) {
            return "INVESTOR_PORTAL";
        }
        return "LANDING_PAGE";
    }

    @org.springframework.beans.factory.annotation.Autowired private org.springframework.jdbc.core.JdbcTemplate counter;
    private String nextTicketNumber() {
        String day=LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE);
        String prefix="SB-"+day+"-";
        counter.update("insert into sb_ticket_seq(day_key,last_no) values(?,0) on duplicate key update last_no=last_no",day);
        long last=counter.queryForObject("select last_no from sb_ticket_seq where day_key=? for update",Long.class,day);
        if(last==0)last=counter.queryForObject("select coalesce(max(cast(substring(ticket_number,13) as unsigned)),0) from support_tickets where ticket_number like ?",Long.class,prefix+"%");
        counter.update("update sb_ticket_seq set last_no=? where day_key=?",last+1,day);
        return prefix+String.format(java.util.Locale.ROOT,"%04d",last+1);
    }

    @Transactional
    public SupportTicket createPublicTicket(String visitorName, String visitorEmail, String visitorMobile, String subject, String category, String message) {
        if (visitorName == null || visitorName.isBlank()) {
            throw new IllegalArgumentException("Full name is required.");
        }
        if (visitorEmail == null || !visitorEmail.trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("A valid email address is required.");
        }
        if (subject == null || subject.isBlank()) {
            throw new IllegalArgumentException("Subject is required.");
        }
        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException("Message is required.");
        }
        SupportTicket t = new SupportTicket();
        t.setTicketNumber(nextTicketNumber());
        t.setVisitorName(visitorName.trim());
        t.setVisitorEmail(visitorEmail.trim().toLowerCase());
        t.setVisitorMobile(visitorMobile == null ? null : visitorMobile.trim());
        t.setSubject(subject.trim());
        t.setCategory(normalizeCategory(category));
        t.setStatus("NEW");
        t.setSource("LANDING_PAGE");
        t.setAdminRead(false);
        t.setUserRead(true);
        t.setCreatedAt(Instant.now());
        t.setUpdatedAt(Instant.now());
        tickets.save(t);

        SupportMessage m = new SupportMessage();
        m.setTicket(t);
        m.setSender(null);
        m.setSenderType("VISITOR");
        m.setSenderName(visitorName.trim());
        m.setSenderEmail(visitorEmail.trim().toLowerCase());
        m.setMessage(message.trim());
        m.setCreatedAt(Instant.now());
        messages.save(m);

        notifyAdminNewTicket(t);
        return t;
    }

    @Transactional
    public SupportTicket createUserTicket(User user, String subject, String category, String message, String source) {
        if (subject == null || subject.isBlank()) {
            throw new IllegalArgumentException("Subject is required.");
        }
        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException("Message is required.");
        }
        SupportTicket t = new SupportTicket();
        t.setTicketNumber(nextTicketNumber());
        t.setUser(user);
        t.setSubject(subject.trim());
        t.setCategory(normalizeCategory(category));
        t.setStatus("OPEN");
        t.setSource(normalizeSource(source, user.getRole()));
        t.setAdminRead(false);
        t.setUserRead(true);
        t.setCreatedAt(Instant.now());
        t.setUpdatedAt(Instant.now());
        tickets.save(t);

        SupportMessage m = new SupportMessage();
        m.setTicket(t);
        m.setSender(user);
        m.setSenderType("USER");
        m.setSenderName(user.getName());
        m.setSenderEmail(user.getEmail());
        m.setMessage(message.trim());
        m.setCreatedAt(Instant.now());
        messages.save(m);

        notifyAdminNewTicket(t);
        return t;
    }

    @Transactional
    public SupportMessage addUserReply(SupportTicket ticket, User user, String message) {
        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException("Message is required.");
        }
        SupportMessage m = new SupportMessage();
        m.setTicket(ticket);
        m.setSender(user);
        m.setSenderType("USER");
        m.setSenderName(user.getName());
        m.setSenderEmail(user.getEmail());
        m.setMessage(message.trim());
        m.setCreatedAt(Instant.now());
        messages.save(m);

        ticket.setUpdatedAt(Instant.now());
        ticket.setAdminRead(false);
        ticket.setUserRead(true);
        if ("RESOLVED".equals(ticket.getStatus()) || "CLOSED".equals(ticket.getStatus())) {
            ticket.setStatus("OPEN");
            ticket.setResolvedAt(null);
            ticket.setResolvedBy(null);
        } else if ("WAITING_FOR_USER".equals(ticket.getStatus())) {
            ticket.setStatus("IN_PROGRESS");
        }
        tickets.save(ticket);
        notifyAdminNewTicket(ticket);
        return m;
    }

    @Transactional
    public SupportMessage addAdminReply(SupportTicket ticket, User admin, String message) {
        if(ticket.isAccountDeleted()) throw new IllegalArgumentException("Replies are disabled for deleted accounts.");
        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException("Message is required.");
        }
        SupportMessage m = new SupportMessage();
        m.setTicket(ticket);
        m.setSender(admin);
        m.setSenderType("ADMIN");
        m.setSenderName(admin.getName());
        m.setSenderEmail(admin.getEmail());
        m.setMessage(message.trim());
        m.setCreatedAt(Instant.now());
        messages.save(m);

        ticket.setUpdatedAt(Instant.now());
        ticket.setAdminRead(true);
        ticket.setUserRead(false);
        if ("NEW".equals(ticket.getStatus())) {
            ticket.setStatus("OPEN");
        }
        tickets.save(ticket);

        String notifyEmail = ticket.getUser() != null ? ticket.getUser().getEmail() : ticket.getVisitorEmail();
        notifyUserReply(notifyEmail, ticket);
        return m;
    }

    @Transactional
    public SupportTicket changeStatus(SupportTicket ticket, String status, User admin) {
        if(ticket.isAccountDeleted()) throw new IllegalArgumentException("Tickets for deleted accounts remain closed.");
        String s = normalizeStatus(status);
        ticket.setStatus(s);
        ticket.setUpdatedAt(Instant.now());
        if ("RESOLVED".equals(s) || "CLOSED".equals(s)) {
            ticket.setResolvedAt(Instant.now());
            ticket.setResolvedBy(admin);
            String notifyEmail = ticket.getUser() != null ? ticket.getUser().getEmail() : ticket.getVisitorEmail();
            notifyUserResolved(notifyEmail, ticket);
        }
        tickets.save(ticket);
        return ticket;
    }

    @Transactional
    public SupportTicket markAdminRead(SupportTicket ticket) {
        ticket.setAdminRead(true);
        if ("NEW".equals(ticket.getStatus())) {
            ticket.setStatus("OPEN");
        }
        ticket.setUpdatedAt(ticket.getUpdatedAt());
        tickets.save(ticket);
        return ticket;
    }

    /**
     * Permanently deletes one ticket and all of its messages. Admin-only;
     * controllers must verify the role before calling.
     */
    @Transactional
    public void deleteTicket(SupportTicket ticket) {
        if (ticket == null || ticket.getId() == null) {
            throw new IllegalArgumentException("Support ticket not found");
        }
        messages.deleteAll(conversation(ticket));
        tickets.delete(ticket);
    }

    private void notifyAdminNewTicket(SupportTicket t) {
        if ("STUDENT_PORTAL".equals(t.getSource()) && Set.of("Student ID appeal","Student registration help","Student account deletion").contains(t.getSubject())) return;
        if (!mailEnabled) {
            return;
        }
        String to = supportEmail == null ? "" : supportEmail.trim();
        if (to.isBlank()) {
            return;
        }
        String from = mailFrom == null ? "" : mailFrom.trim();
        if (from.isBlank()) {
            from = to;
        }
        try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime,true,"UTF-8");
            helper.setFrom(from, "StartupBridge Support");
            helper.setTo(to);
            helper.setSubject("New support request " + t.getTicketNumber() + " — " + t.getSubject());
            com.startupbridge.review.ReportDelivery.message(helper,"A new support request was submitted.\n\nTicket: " + t.getTicketNumber() + "\nSubject: " + t.getSubject() + "\nCategory: " + t.getCategory() + "\nSource: " + t.getSource() + "\nStatus: " + t.getStatus());
            mailSender.send(mime);
        } catch (Exception ex) {
            log.debug("Support admin notification skipped: {}", ex.getMessage());
        }
    }

    private void notifyUserReply(String to, SupportTicket t) {
        if ("STUDENT_PORTAL".equals(t.getSource()) && Set.of("Student ID appeal","Student registration help","Student account deletion").contains(t.getSubject())) return;
        if (!mailEnabled || to == null || to.isBlank()) {
            return;
        }
        String from = mailFrom == null ? "" : mailFrom.trim();
        if (from.isBlank()) {
            from = supportEmail == null ? "" : supportEmail.trim();
        }
        if (from.isBlank()) {
            return;
        }
        try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime,true,"UTF-8");
            helper.setFrom(from, "StartupBridge Support");
            helper.setTo(to.trim());
            helper.setSubject("Support update for " + t.getTicketNumber());
            com.startupbridge.review.ReportDelivery.message(helper,"Our support team replied to your request " + t.getTicketNumber() + " (" + t.getSubject() + "). Sign in to StartupBridge to view the reply.");
            mailSender.send(mime);
        } catch (Exception ex) {
            log.debug("Support user notification skipped: {}", ex.getMessage());
        }
    }

    private void notifyUserResolved(String to, SupportTicket t) {
        if ("STUDENT_PORTAL".equals(t.getSource()) && Set.of("Student ID appeal","Student registration help","Student account deletion").contains(t.getSubject())) return;
        if (!mailEnabled || to == null || to.isBlank()) {
            return;
        }
        String from = mailFrom == null ? "" : mailFrom.trim();
        if (from.isBlank()) {
            from = supportEmail == null ? "" : supportEmail.trim();
        }
        if (from.isBlank()) {
            return;
        }
        try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime,true,"UTF-8");
            helper.setFrom(from, "StartupBridge Support");
            helper.setTo(to.trim());
            helper.setSubject("Support request " + t.getTicketNumber() + " resolved");
            com.startupbridge.review.ReportDelivery.message(helper,"Your support request " + t.getTicketNumber() + " has been marked as resolved. Reply if you still need help.");
            mailSender.send(mime);
        } catch (Exception ex) {
            log.debug("Support resolved notification skipped: {}", ex.getMessage());
        }
    }

    public List<SupportMessage> conversation(SupportTicket ticket) {
        return messages.findByTicketOrderByCreatedAtAsc(ticket);
    }
}
