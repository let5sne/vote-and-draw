<script setup lang="ts">
// Placeholder view
</script>

<template>
  <div class="result-view safe-area-top safe-area-bottom">
    <van-nav-bar title="投票结果" left-arrow @click-left="$router.back()" />
    <div class="content">
      <van-empty description="结果统计中..." />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.result-view {
  min-height: 100vh;
  background: #f5f5f5;
}

.content {
  padding: 16px;
}
</style>
