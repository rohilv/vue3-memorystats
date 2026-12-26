<template>
  <main>
    <h1>nuxt-memorystats playground</h1>
    <button @click="chunks.push(new Array(1_000_000).fill(0).map(Math.random))">Allocate ~8 MB</button>
    <p>Holding {{ chunks.length }} chunk(s).</p>
  </main>
</template>

<script setup lang="ts">
const chunks = ref<number[][]>([])
</script>
