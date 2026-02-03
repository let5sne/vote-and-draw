<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAdminStore } from '../stores/admin';
import { TICKET_TYPES } from '@gala/shared/constants';

const router = useRouter();
const admin = useAdminStore();

function goBack() {
  router.push('/');
}

// Compute award statistics grouped by award config from server
const awardResults = computed(() => {
  const results: Array<{
    awardType: string;
    awardName: string;
    awardIcon: string;
    remark: string;
    programs: Array<{ id: string; name: string; teamName: string; votes: number; percentage: number }>;
    totalVotes: number;
  }> = [];

  // Process each award from admin store
  admin.awards.forEach(award => {
    const awardType = award.id;
    const programStats: Map<string, { name: string; teamName: string; votes: number }> = new Map();
    
    // Aggregate stamps by program for this award type
    admin.programs.forEach(program => {
      if (program.stamps && program.stamps.length > 0) {
        const count = program.stamps.filter((s: any) => s.ticketType === awardType).length;
        if (count > 0) {
          programStats.set(program.id, {
            name: program.name,
            teamName: program.teamName,
            votes: count,
          });
        }
      }
    });

    // Calculate total votes for this award
    let totalVotes = 0;
    programStats.forEach(p => totalVotes += p.votes);

    // Convert to array and sort by votes descending
    const programs = Array.from(programStats.entries())
      .map(([id, data]) => ({
        id,
        name: data.name,
        teamName: data.teamName,
        votes: data.votes,
        percentage: totalVotes > 0 ? Math.round((data.votes / totalVotes) * 100) : 0,
      }))
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 5); // Top 5 per award

    results.push({
      awardType,
      awardName: award.name,
      awardIcon: award.icon,
      remark: award.remark || '',
      programs,
      totalVotes,
    });
  });

  return results;
});

// Connect to admin store on mount
onMounted(() => {
  admin.connect();
});
</script>

<template>
  <div class="vote-results-view">
    <!-- Header -->
    <header class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1 class="title gold-text">结果展示</h1>
      <div class="status-indicator">
        <span class="dot" :class="admin.isConnected ? 'online' : 'offline'"></span>
        {{ admin.isConnected ? '已连接' : '连接中...' }}
      </div>
    </header>

    <!-- Results grid - 7 award categories -->
    <main class="results-grid">
      <div v-for="award in awardResults" :key="award.awardType" class="category-card">
        <div class="category-header">
          <h2 class="category-name">{{ award.awardName }}</h2>
          <span class="total-votes">{{ award.totalVotes }} 票</span>
        </div>
        <div class="award-stamp">{{ award.awardIcon }}</div>
        <p v-if="award.remark" class="category-remark">{{ award.remark }}</p>
        
        <div class="results-list">
          <div v-if="award.programs.length === 0" class="no-results">
            暂无投票
          </div>
          <div
            v-else
            v-for="(result, index) in award.programs"
            :key="result.id"
            class="result-item"
            :class="{ winner: index === 0 }"
          >
            <span class="rank">{{ index + 1 }}</span>
            <div class="info">
              <span class="name">{{ result.name }}</span>
              <span class="team">{{ result.teamName }}</span>
            </div>
            <div class="bar-container">
              <div class="bar" :style="{ width: result.percentage + '%' }"></div>
            </div>
            <span class="votes">{{ result.votes }}票</span>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style lang="scss" scoped>
@use '../assets/styles/variables.scss' as *;

.vote-results-view {
  width: 100%;
  height: 100%;
  background: radial-gradient(circle at center, #b91c1c 0%, #7f1d1d 100%);
  display: flex;
  flex-direction: column;
  overflow: auto;
  position: relative;

  // Add a subtle paper texture overlay
  &::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background-image: url("https://www.transparenttextures.com/patterns/pinstriped-suit.png");
    opacity: 0.1;
    pointer-events: none;
  }
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30px 60px;
  flex-shrink: 0;
  z-index: 10;

  .back-btn {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba($color-gold, 0.5);
    color: $color-gold;
    padding: 10px 20px;
    border-radius: 30px;
    cursor: pointer;
    font-size: 14px;
    transition: all $transition-fast;
    backdrop-filter: blur(5px);

    &:hover {
      background: rgba($color-gold, 0.2);
      transform: translateX(-4px);
    }
  }

  .title {
    font-size: 48px;
    font-weight: 800;
    letter-spacing: 4px;
    text-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  }

  .status-indicator {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    color: rgba(255, 255, 255, 0.8);
    background: rgba(0, 0, 0, 0.2);
    padding: 8px 16px;
    border-radius: 20px;

    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;

      &.online {
        background: #4ade80;
        box-shadow: 0 0 12px #4ade80;
      }

      &.offline {
        background: #94a3b8;
      }
    }
  }
}

.results-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 40px;
  padding: 20px 60px 80px;
  align-content: start;
}

.category-card {
  position: relative;
  background: #fdfcf0; // Parchment color
  background-image: radial-gradient(#e5e7eb 0.5px, transparent 0.5px);
  background-size: 20px 20px;
  border-radius: 4px;
  padding: 30px;
  box-shadow: 
    0 10px 30px rgba(0, 0, 0, 0.3),
    0 1px 2px rgba(0, 0, 0, 0.1);
  color: #2c2c2c;
  min-height: 380px;
  display: flex;
  flex-direction: column;
  transition: transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  
  // Random staggered rotation for organic "tossed on table" look
  &:nth-child(odd) { transform: rotate(-1deg); }
  &:nth-child(even) { transform: rotate(1.5deg); }
  &:nth-child(3n) { transform: rotate(-0.5deg); }
  
  &:hover {
    transform: rotate(0) scale(1.02);
    z-index: 5;
  }

  // Airmail-style decorative border
  &::after {
    content: '';
    position: absolute;
    top: 5px; left: 5px; right: 5px; bottom: 5px;
    border: 1px solid rgba(185, 28, 28, 0.1);
    pointer-events: none;
  }

  .category-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
    padding-bottom: 12px;
    border-bottom: 2px solid #b91c1c;

    .category-name {
      font-size: 28px;
      color: #b91c1c;
      font-weight: 800;
      margin: 0;
      font-family: 'SimSun', serif;
    }

    .total-votes {
      font-size: 14px;
      color: #7f1d1d;
      background: rgba(185, 28, 28, 0.08);
      padding: 4px 12px;
      border: 1px solid rgba(185, 28, 28, 0.2);
      border-radius: 4px;
      font-weight: 600;
    }
  }

  .award-stamp {
    position: absolute;
    top: 20px;
    right: 20px;
    font-size: 64px;
    opacity: 0.1;
    transform: rotate(20deg);
    filter: grayscale(1);
    pointer-events: none;
    z-index: 0;
    user-select: none;
  }

  .category-remark {
    font-size: 16px;
    color: #4b5563;
    font-family: 'Kaiti', 'STKaiti', serif;
    line-height: 1.6;
    margin: 0 0 24px 0;
    padding: 12px;
    background: rgba(0, 0, 0, 0.02);
    border-radius: 8px;
    border-left: 4px solid rgba($color-gold, 0.4);
    font-style: normal;
  }

  .results-list {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .no-results {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #94a3b8;
    font-style: italic;
    font-size: 18px;
    font-family: 'Kaiti', serif;
    letter-spacing: 2px;
    border: 2px dashed #e2e8f0;
    border-radius: 8px;
  }

  .result-item {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 12px 16px;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);

    &.winner {
      background: #fffbef;
      border: 1.5px solid #b91c1c;
      box-shadow: 0 4px 6px rgba(185, 28, 28, 0.1);

      .rank {
        background: #b91c1c;
        color: white;
      }

      .name {
        color: #b91c1c;
        font-weight: bold;
      }

      .bar {
        background: linear-gradient(90deg, #991b1b, #ef4444);
      }
    }

    .rank {
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f1f5f9;
      color: #64748b;
      border-radius: 50%;
      font-size: 14px;
      font-weight: 800;
      flex-shrink: 0;
    }

    .info {
      display: flex;
      flex-direction: column;
      min-width: 100px;
      max-width: 140px;
    }

    .name {
      font-size: 16px;
      color: #1e293b;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .team {
      font-size: 12px;
      color: #64748b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .bar-container {
      flex: 1;
      height: 14px;
      background: #f8fafc;
      border: 1px solid #f1f5f9;
      border-radius: 10px;
      overflow: hidden;

      .bar {
        height: 100%;
        background: linear-gradient(90deg, #475569, #94a3b8);
        border-radius: 10px;
        transition: width 1s cubic-bezier(0.16, 1, 0.3, 1);
      }
    }

    .votes {
      width: 55px;
      text-align: right;
      font-size: 16px;
      color: #1e293b;
      font-weight: 800;
      font-family: 'monospace';
      flex-shrink: 0;
    }
  }
}

// Custom Scrollbar
.vote-results-view::-webkit-scrollbar {
  width: 12px;
}
.vote-results-view::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.1);
}
.vote-results-view::-webkit-scrollbar-thumb {
  background: rgba($color-gold, 0.3);
  border-radius: 6px;
  border: 3px solid transparent;
  background-clip: content-box;
}

// Responsive
@media (max-width: 1200px) {
  .results-grid {
    grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
    padding: 20px 30px;
  }
}

@media (max-width: 768px) {
  .header {
    padding: 20px;
    flex-direction: column;
    gap: 15px;

    .title { font-size: 32px; }
  }

  .results-grid {
    padding: 10px 20px;
    gap: 20px;
  }

  .category-card {
    min-height: auto;
    padding: 20px;
  }
}
</style>
