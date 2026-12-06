package com.digitallibrary.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.digitallibrary.BorrowRecord;

public interface BorrowRecordRepository extends JpaRepository<BorrowRecord, Long> {

    boolean existsByUserIdAndBookIdAndStatus(Long userId, Long bookId, String status);

    List<BorrowRecord> findByUserIdOrderByIdDesc(Long userId);

    List<BorrowRecord> findAllByOrderByIdDesc();

    void deleteByBookId(Long bookId);
}
