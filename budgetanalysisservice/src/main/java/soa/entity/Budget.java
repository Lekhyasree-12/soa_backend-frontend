package soa.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "budget_allocations",
    uniqueConstraints = {
        @UniqueConstraint(columnNames = {"budget_year", "budget_month", "category"})
    }
)
public class Budget {

    public static final int ANNUAL_MONTH = 0;
    public static final String ALL_CATEGORIES = "ALL";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "budget_year", nullable = false)
    private Integer year;

    @Column(name = "budget_month", nullable = false)
    private Integer month = ANNUAL_MONTH;

    @Column(nullable = false)
    private String category = ALL_CATEGORIES;

    @Column(nullable = false)
    private Double allocatedAmount;

    private String notes;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    public Budget() {
    }

    public Budget(Long id, Integer year, Integer month, String category,
                  Double allocatedAmount, String notes) {
        this.id = id;
        this.year = year;
        this.month = month != null ? month : ANNUAL_MONTH;
        this.category = (category == null || category.isBlank()) ? ALL_CATEGORIES : category.trim();
        this.allocatedAmount = allocatedAmount;
        this.notes = notes;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.month == null) {
            this.month = ANNUAL_MONTH;
        }
        if (this.category == null || this.category.isBlank()) {
            this.category = ALL_CATEGORIES;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Integer getYear() {
        return year;
    }

    public void setYear(Integer year) {
        this.year = year;
    }

    public Integer getMonth() {
        return month;
    }

    public void setMonth(Integer month) {
        this.month = month;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public Double getAllocatedAmount() {
        return allocatedAmount;
    }

    public void setAllocatedAmount(Double allocatedAmount) {
        this.allocatedAmount = allocatedAmount;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
