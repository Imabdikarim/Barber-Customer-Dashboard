<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { api, auth, errorMessage, money } from './api';

const props = defineProps({
    user: { type: Object, default: null },
    token: { type: String, default: '' },
});

const emit = defineEmits(['browse', 'appointments', 'sign-in', 'expired']);
const rows = ref([]);
const loading = ref(Boolean(props.token));
const error = ref('');
const controller = new AbortController();

const paymentLabels = {
    awaiting: 'Payment needed',
    submitted: 'Under review',
    rejected: 'Proof rejected',
    approved: 'Payment approved',
    expired: 'Payment window expired',
};

const statusLabels = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    checked_in: 'Checked in',
    in_progress: 'In progress',
    completed: 'Completed',
    canceled: 'Canceled',
    no_show: 'No-show',
    expired: 'Expired',
};

function dateTime(row) {
    return new Intl.DateTimeFormat('en-GB', {
        timeZone: row.timezone || 'Africa/Mogadishu',
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(row.starts_at));
}

onMounted(async () => {
    if (!props.token) return;

    try {
        const { data } = await api.get('/customer/appointments', {
            ...auth(props.token),
            signal: controller.signal,
        });

        rows.value = data.data.slice(0, 3);
    } catch (failure) {
        if (controller.signal.aborted) return;
        if (failure.response?.status === 401) emit('expired');
        else error.value = errorMessage(failure);
    } finally {
        if (!controller.signal.aborted) loading.value = false;
    }
});

onUnmounted(() => controller.abort());
</script>

<template>
    <section class="overview stack">
        <div class="welcome">
            <div>
                <h1>{{ user ? 'Welcome, ' + user.name : 'Barber Booking' }}</h1>
                <p>{{ user ? 'Find a time for your next visit.' : 'Browse shops, check available times, and book your next visit.' }}</p>
            </div>
            <button class="welcome-action" type="button" @click="$emit('browse')">Browse shops</button>
        </div>

        <section class="panel overview-bookings" aria-labelledby="overview-bookings">
            <div class="page-head">
                <h2 id="overview-bookings">Your appointments</h2>
                <button v-if="user" type="button" @click="$emit('appointments')">View all</button>
            </div>

            <p v-if="loading" role="status">Loading appointments…</p>
            <p v-else-if="error" class="feedback error" role="alert">{{ error }}</p>

            <div v-else-if="!user" class="overview-empty">
                <p>Sign in to see your bookings and check your payment status.</p>
                <button class="primary" type="button" @click="$emit('sign-in')">Sign in</button>
            </div>

            <p v-else-if="!rows.length">You have no bookings yet.</p>

            <ul v-else class="booking-list">
                <li v-for="row in rows" :key="row.id" class="booking-row">
                    <div>
                        <strong>{{ row.service }}</strong>
                        <p>{{ row.shop.name }} · {{ dateTime(row) }}</p>
                    </div>
                    <div class="booking-meta">
                        <span class="chip">{{ statusLabels[row.status] || row.status }}</span>
                        <span>{{ money.format(row.price_cents / 100) }}</span>
                        <span v-if="row.status !== 'canceled'" class="payment-label">
                            {{ paymentLabels[row.payment_status] }}
                        </span>
                    </div>
                </li>
            </ul>
        </section>
    </section>
</template>

<style scoped>
.welcome {
    padding: clamp(1.3rem, 4vw, 2.6rem);
    border-radius: 1.1rem;
    background: #153b2c;
    color: white;
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
}

.welcome p { color: #d2e8da; }
.welcome-action { background: #c9efd6; color: #153b2c; border-color: #c9efd6; }
.overview-bookings { margin-top: 0; }
.overview-empty { display: grid; gap: .75rem; padding-block: .75rem; }
.booking-list { list-style: none; margin: .75rem 0 0; padding: 0; }

.booking-row {
    border-top: 1px solid #e3ebe5;
    padding-block: 1rem;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: .75rem;
}

.booking-row:last-child { padding-bottom: 0; }
.booking-row p { margin: .15rem 0 0; }
.booking-meta { display: flex; align-items: center; flex-wrap: wrap; gap: .65rem; }
.payment-label { color: #445c50; font-size: .85rem; }
</style>