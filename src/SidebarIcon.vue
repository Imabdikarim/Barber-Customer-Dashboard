<script setup>
defineProps({
    name: { type: String, required: true },
});

const paths = {
    overview: 'M3.5 3.5h7v7h-7z M13.5 3.5h7v7h-7z M3.5 13.5h7v7h-7z M13.5 13.5h7v7h-7z',
    shops: 'M3 10l2-6h14l2 6 M3 10v1a2.25 2.25 0 0 0 4.5 0 2.25 2.25 0 0 0 4.5 0 2.25 2.25 0 0 0 4.5 0 2.25 2.25 0 0 0 4.5 0v-1 M5 13v7h14v-7 M10 20v-4h4v4',
    appointments: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 3v4 M17 3v4 M3 10h18 M9 15l2 2 4-4',
};
</script>

<template>
    <svg
        class="sidebar-icon"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.65"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        <path :d="paths[name]" />
    </svg>
</template>

<style scoped>
.sidebar-icon {
    display: block;
    flex: 0 0 18px;
}
</style>