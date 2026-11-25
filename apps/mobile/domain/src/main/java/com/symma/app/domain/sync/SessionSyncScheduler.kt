package com.symma.app.domain.sync

interface SessionSyncScheduler {

    /** Leaves a sync that is already scheduled, including one waiting out its backoff, untouched. */
    fun enqueue()

    /** Starts a fresh run now, which also gives sessions that ended in ERROR a new set of attempts. */
    fun syncNow()
}
