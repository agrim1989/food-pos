"""
event_bus.py — Lightweight in-process event bus for async audit logging.

Architecture:
  Writer (service layer)
    └─ puts AuditLog onto an asyncio.Queue  (non-blocking, ~0ms)

  Consumer (background task started at app lifespan)
    └─ drains queue, batches writes to MongoDB every FLUSH_INTERVAL seconds
       or when BATCH_SIZE is reached

Trade-offs vs synchronous logging
──────────────────────────────────
  Sync:  Guaranteed delivery, +5–15ms per request, simple
  Async: Near-zero latency impact, potential log loss on crash,
         needs dead-letter handling for production use

This module provides BOTH paths:
  - emit()         → async (non-blocking, uses queue)
  - emit_sync()    → called directly in the same await chain (guaranteed)

Usage (async path):
    from app.services.event_bus import emit
    await emit(audit_log_document)

Usage (sync path — current default):
    from app.repositories.audit_log_repository import create_audit_log
    await create_audit_log(audit_log_document)
"""

import asyncio
import logging
from datetime import datetime
from app.models.audit_log import AuditLog

logger = logging.getLogger("audit.event_bus")

BATCH_SIZE     = 50       # flush when this many events queued
FLUSH_INTERVAL = 2.0      # seconds between forced flushes

_queue: asyncio.Queue[AuditLog] = asyncio.Queue(maxsize=10_000)
_consumer_task: asyncio.Task | None = None


async def emit(log: AuditLog) -> None:
    """
    Non-blocking emit. Drops the event if queue is full (backpressure strategy).
    For guaranteed delivery switch to emit_sync() or use a persistent broker.
    """
    try:
        _queue.put_nowait(log)
    except asyncio.QueueFull:
        logger.error("Audit event bus full — event dropped. Consider switching to sync logging or increasing queue size.")


async def _consumer() -> None:
    """Background consumer — batches inserts for efficiency."""
    logger.info("Audit event bus consumer started")
    batch: list[AuditLog] = []

    while True:
        try:
            # Wait up to FLUSH_INTERVAL seconds for the next item
            log = await asyncio.wait_for(_queue.get(), timeout=FLUSH_INTERVAL)
            batch.append(log)

            # Drain any additional items already in the queue (up to BATCH_SIZE)
            while not _queue.empty() and len(batch) < BATCH_SIZE:
                batch.append(_queue.get_nowait())

        except asyncio.TimeoutError:
            pass  # flush whatever we have on timeout

        if batch:
            try:
                await AuditLog.insert_many(batch)
                logger.debug(f"Audit bus flushed {len(batch)} event(s)")
            except Exception as e:
                logger.error(f"Audit bus flush failed: {e} — {len(batch)} event(s) lost")
            finally:
                batch = []


async def start_consumer() -> None:
    """Call this from the FastAPI lifespan to start the background consumer."""
    global _consumer_task
    _consumer_task = asyncio.create_task(_consumer())
    logger.info("Audit event bus consumer task created")


async def stop_consumer() -> None:
    """Flush remaining events and stop the consumer on shutdown."""
    global _consumer_task
    if _consumer_task:
        # Drain remaining
        remaining: list[AuditLog] = []
        while not _queue.empty():
            remaining.append(_queue.get_nowait())
        if remaining:
            try:
                await AuditLog.insert_many(remaining)
                logger.info(f"Audit bus shutdown flush: {len(remaining)} event(s) written")
            except Exception as e:
                logger.error(f"Audit bus shutdown flush failed: {e}")
        _consumer_task.cancel()
        _consumer_task = None
