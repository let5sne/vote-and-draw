<script setup lang="ts">
// Placeholder view
</script>

<template>
  <div class="vote-category-view safe-area-top safe-area-bottom">
    <van-nav-bar title="投票" left-arrow @click-left="$router.back()" />
    <div class="content">
      <van-empty description="候选人列表加载中..." />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.vote-category-view {
  min-height: 100vh;
  background: #f5f5f5;
}

.content {
  padding: 16px;
}
</style>
