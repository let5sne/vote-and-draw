-- cast_vote.lua
-- Atomic vote casting with 7-ticket system
--
-- Business Rules:
-- 1. Each user has 7 distinct tickets (creative, visual, etc.)
-- 2. Each ticket can only be assigned to ONE program
-- 3. A user can only give ONE ticket to each program (no multi-ticket to same program)
-- 4. 禁止同一用户在同一奖项重复投票（不允许改投）
--
-- KEYS[1] = vote:user:{userId}:tickets (Hash)
-- KEYS[2] = vote:user:{userId}:programs (Set)
-- KEYS[3] = vote:count:{programId}:{ticketType} (String counter)
-- KEYS[4] = vote:leaderboard:{ticketType} (Sorted Set)
-- KEYS[5] = vote:program:{programId}:voters (Set)
-- KEYS[6] = vote:sync:queue (List)
-- KEYS[7] = vote:lock:{userId} (String)
--
-- ARGV[1] = userId
-- ARGV[2] = programId
-- ARGV[3] = ticketType
-- ARGV[4] = timestamp
-- ARGV[5] = lockTtlMs

local user_tickets_key = KEYS[1]
local user_programs_key = KEYS[2]
local count_key = KEYS[3]
local leaderboard_key = KEYS[4]
local program_voters_key = KEYS[5]
local sync_queue_key = KEYS[6]
local lock_key = KEYS[7]

local user_id = ARGV[1]
local program_id = ARGV[2]
local ticket_type = ARGV[3]
local timestamp = ARGV[4]
local lock_ttl = tonumber(ARGV[5])

-- Step 1: Acquire distributed lock
local lock_acquired = redis.call('SET', lock_key, timestamp, 'NX', 'PX', lock_ttl)
if not lock_acquired then
    return cjson.encode({
        success = false,
        error = 'LOCK_FAILED',
        message = 'Another vote operation in progress'
    })
end

-- Step 2: Check if user already voted for this program with ANY ticket
local already_voted_program = redis.call('SISMEMBER', user_programs_key, program_id)
local current_ticket_program = redis.call('HGET', user_tickets_key, ticket_type)

-- Case: User already used this ticket (no re-vote allowed)
if current_ticket_program and current_ticket_program ~= false then
    redis.call('DEL', lock_key)
    return cjson.encode({
        success = false,
        error = 'ALREADY_VOTED',
        message = 'You already used this ticket'
    })
end

-- Case: User already voted for this program with a DIFFERENT ticket
if already_voted_program == 1 and current_ticket_program ~= program_id then
    redis.call('DEL', lock_key)
    return cjson.encode({
        success = false,
        error = 'ALREADY_VOTED_PROGRAM',
        message = 'You already voted for this program with another ticket'
    })
end

-- Step 3: Cast the new vote
-- 4a: Set the ticket assignment
redis.call('HSET', user_tickets_key, ticket_type, program_id)

-- 4b: Add program to user's voted programs
redis.call('SADD', user_programs_key, program_id)

-- 4c: Increment vote count
local new_count = redis.call('INCR', count_key)

-- 4d: Update leaderboard
redis.call('ZINCRBY', leaderboard_key, 1, program_id)

-- 4e: Add user to program's voters
redis.call('SADD', program_voters_key, user_id)

-- Step 5: Queue for MySQL sync
local vote_record = cjson.encode({
    action = 'cast',
    user_id = user_id,
    program_id = program_id,
    ticket_type = ticket_type,
    timestamp = timestamp
})
redis.call('RPUSH', sync_queue_key, vote_record)

-- Step 6: Release lock
redis.call('DEL', lock_key)

return cjson.encode({
    success = true,
    program_id = program_id,
    ticket_type = ticket_type,
    new_count = new_count
})
