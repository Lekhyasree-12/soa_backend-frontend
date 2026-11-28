package soa.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.Immutable;

/**
 * Read-only view of the shared {@code users} table managed by authservice.
 */
@Entity
@Immutable
@Table(name = "users")
public class UserRecord {

    @Id
    private Long id;

    private String username;

    private String email;

    private String role;

    public UserRecord() {
    }

    public UserRecord(Long id, String username, String email, String role) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.role = role;
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }
}
