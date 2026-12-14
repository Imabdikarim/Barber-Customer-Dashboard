<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { api, auth, errorMessage, money } from './api';
import AccountForm from './AccountForm.vue';
import MyAppointments from './MyAppointments.vue';

const token = ref(sessionStorage.getItem('customer-token') ?? '');
const user = ref(null);
const showAccount = ref(false);
const view = ref('shop');
const directory = ref([]);
const search = ref('');
const directoryPage = ref(1);
const directoryNext = ref(false);
const customerNotice = ref('');
const afterSignIn = ref('shop');
const base = '/booking/shops';

const slug = ref(/^\/shops\/([a-z0-9-]+)\/?$/.exec(window.location.pathname)?.[1] ?? '');
const catalog = ref(null);
const serviceId = ref('');
const barberId = ref('');
const chairId = ref('');
const date = ref('');
const result = ref(null);
const selected = ref(null);
const busy = ref(false);
const error = ref('');
let request;

const shopPath = computed(() => base + '/' + encodeURIComponent(catalog.value.shop.slug));
const service = computed(() => catalog.value?.services.find(item => item.id === serviceId.value));
const canSearch = computed(() => catalog.value?.services.length && catalog.value.chairs.length && catalog.value.barbers.length);

watch([serviceId, barberId, chairId, date], () => {
    result.value = null;
    selected.value = null;
    error.value = '';
});

async function loadShop() {
    const requested = slug.value.trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(requested)) {
        error.value = 'Enter the shop slug from the shop’s booking link.';
        return;
    }

    request?.abort();
    const controller = request = new AbortController();
    busy.value = true;
    error.value = '';
    view.value = 'shop';
    catalog.value = null;
    result.value = null;
    selected.value = null;

    try {
        const { data } = await api.get(base + '/' + encodeURIComponent(requested), { signal: controller.signal });
        if (controller.signal.aborted) return;

        if (!data.data?.shop) throw new Error('Laravel did not return a shop.');
        catalog.value = data.data;
        date.value = catalog.value.first_date;
        serviceId.value = catalog.value.services[0]?.id ?? '';
        barberId.value = '';
        chairId.value = '';
        window.history.replaceState(null, '', '/shops/' + catalog.value.shop.slug);
    } catch (failure) {
        if (!controller.signal.aborted) error.value = failure.response?.status === 404
            ? 'This shop is unavailable. Check the booking link.'
            : errorMessage(failure);
    } finally {
        if (!controller.signal.aborted) busy.value = false;
    }
}

async function findTimes() {
    request?.abort();
    const controller = request = new AbortController();
    busy.value = true;
    error.value = '';
    result.value = null;
    selected.value = null;

    try {
        const { data } = await api.get(shopPath.value + '/availability', {
            signal: controller.signal,
            params: {
                date: date.value,
                service_id: serviceId.value,
                barber_id: barberId.value || undefined,
                chair_id: chairId.value || undefined,
            },
        });
        if (!controller.signal.aborted) result.value = data.data;
    } catch (failure) {
        if (!controller.signal.aborted) error.value = errorMessage(failure);
    } finally {
        if (!controller.signal.aborted) busy.value = false;
    }
}

function time(value) {
    return new Intl.DateTimeFormat('en-GB', {
        timeZone: catalog.value.timezone, hour: '2-digit', minute: '2-digit',
    }).format(new Date(value));
}

function names(key, ids) {
    return catalog.value[key].filter(item => ids.includes(item.id)).map(item => item.name).join(', ');
}

function switchShop() {
    request?.abort();
    busy.value = false;
    view.value = 'shop';
    catalog.value = null;
    error.value = '';
    result.value = null;
    selected.value = null;
    window.history.replaceState(null, '', '/');
}

async function browse(next = 1) {
    if (busy.value) return;
    view.value = 'directory';
    error.value = '';
    busy.value = true;

    try {
        const { data } = await api.get(base, { params: { page: next, search: search.value || undefined } });
        directory.value = data.data;
        directoryPage.value = next;
        directoryNext.value = Boolean(data.next_page_url);
    } catch (failure) {
        error.value = errorMessage(failure);
    } finally {
        busy.value = false;
    }
}

function openShop(shopSlug) {
    slug.value = shopSlug;
    loadShop();
}

function setSession(session) {
    token.value = session.token;
    user.value = session.user;
    sessionStorage.setItem('customer-token', token.value);
    showAccount.value = false;
    view.value = afterSignIn.value;
}

function clearSession() {
    token.value = '';
    user.value = null;
    sessionStorage.removeItem('customer-token');

    if (view.value === 'appointments') {
        view.value = 'shop';
    }
}

function signIn(next = 'shop') {
    afterSignIn.value = next;
    showAccount.value = true;
}

async function signOut() {
    try {
        await api.post('/customer/logout', {}, auth(token.value));
        clearSession();
        customerNotice.value = '';
    } catch (failure) {
        if (failure.response?.status === 401) clearSession();
        else error.value = errorMessage(failure);
    }
}

function appointments() {
    if (!user.value) return signIn('appointments');
    error.value = '';
    view.value = 'appointments';
}

async function reserve() {
    if (!user.value) return signIn('shop');
    if (!selected.value || busy.value) return;
    busy.value = true;
    error.value = '';

    try {
        await api.post('/customer/shops/' + encodeURIComponent(catalog.value.shop.slug) + '/appointments', {
            service_id: serviceId.value,
            starts_at: selected.value.starts_at,
            barber_id: barberId.value || null,
            chair_id: chairId.value || null,
        }, auth(token.value));
        selected.value = null;
        result.value = null;
        customerNotice.value = 'Time reserved. Follow the payment instructions below and upload your proof before the deadline.';
        view.value = 'appointments';
    } catch (failure) {
        if (failure.response?.status === 401) {
            clearSession();
            signIn('shop');
        } else {
            error.value = errorMessage(failure);
        }
    } finally {
        busy.value = false;
    }
}

onMounted(async () => {
    if (slug.value) loadShop();
    else browse();

    if (token.value) {
        try {
            const { data } = await api.get('/customer/user', auth(token.value));
            user.value = data.user;
        } catch {
            clearSession();
        }
    }
});
onUnmounted(() => request?.abort());
</script>

<template>
    <header>
        <div class="wrap nav">
            <a href="/">Barber Booking</a>
            <nav class="actions" aria-label="Main navigation">
                <button type="button" :disabled="busy" @click="browse()">Browse shops</button>
                <button type="button" :disabled="busy" @click="appointments">My appointments</button>
                <button v-if="user" type="button" :disabled="busy" @click="signOut">Sign out</button>
                <button v-else type="button" :disabled="busy" @click="signIn(view)">Sign in</button>
            </nav>
        </div>
    </header>
    <main class="wrap" :aria-busy="busy">
        <AccountForm v-if="showAccount" class="mb" @session="setSession" @close="showAccount = false" />

        <template v-if="view === 'appointments' && user">
            <p v-if="customerNotice" class="feedback success" role="status">{{ customerNotice }}</p>
            <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
            <MyAppointments :token="token" @expired="clearSession" @shop="openShop" />
        </template>

        <section v-else-if="view === 'directory'" class="stack">
            <div class="shop"><div><h1>Find a barbershop</h1><p>Browse shops and see the times they have available.</p></div></div>
            <form class="panel actions directory-search" @submit.prevent="browse()">
                <label>Shop name<input v-model.trim="search" type="search" maxlength="100" placeholder="Search by name"></label>
                <button class="primary" :disabled="busy">{{ busy ? 'Loading…' : 'Search' }}</button>
                <button :disabled="busy" type="button" @click="switchShop">Enter shop slug</button>
            </form>
            <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
            <p v-if="!directory.length && !busy && !error" class="panel">No listed shops match. You can still open a shop from its booking link.</p>
            <div class="shop-grid">
                <article v-for="shop in directory" :key="shop.slug" class="panel shop-card">
                    <h2>{{ shop.name }}</h2>
                    <a :href="'/shops/' + shop.slug" @click.prevent="openShop(shop.slug)">View services and times</a>
                </article>
            </div>

            <div v-if="directoryPage > 1 || directoryNext" class="actions">
                <button :disabled="busy || directoryPage === 1" @click="browse(directoryPage - 1)">Previous</button>
                <button :disabled="busy || !directoryNext" @click="browse(directoryPage + 1)">Next</button>
            </div>
        </section>

        <form v-else-if="!catalog" class="panel lookup" @submit.prevent="loadShop">
            <h1>Find your shop</h1>
            <p>Open your shop’s booking link or enter its slug here.</p>
            <label>Shop slug<input v-model.trim="slug" placeholder="somali-barber" required :disabled="busy"></label>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
            <button class="primary" :disabled="busy">{{ busy ? 'Opening…' : 'Open shop' }}</button>
        </form>

        <template v-else>
            <div class="shop">
                <div><h1>{{ catalog.shop.name }}</h1><p>Available appointments · {{ catalog.timezone }}</p></div>
                <button class="secondary" type="button" :disabled="busy" @click="switchShop">Change shop</button>
            </div>

            <form class="panel" @submit.prevent="findTimes">
                <h2>Find a time</h2>
                <p v-if="!canSearch">This shop needs at least one service, barber, and active chair before it can show booking times.</p>
                <fieldset v-else :disabled="busy">
                    <label>Service
                        <select v-model="serviceId" required>
                            <option v-for="item in catalog.services" :key="item.id" :value="item.id">
                                {{ item.name }} · {{ item.minutes }} min · {{ money.format(item.price) }}
                            </option>
                        </select>
                    </label>
                    <label>Date
                        <input v-model="date" type="date" :min="catalog.first_date" :max="catalog.last_date" required>
                    </label>
                    <label>Barber
                        <select v-model="barberId">
                            <option value="">Any available barber</option>
                            <option v-for="item in catalog.barbers" :key="item.id" :value="item.id">{{ item.name }}</option>
                        </select>
                    </label>
                    <label>Chair
                        <select v-model="chairId">
                            <option value="">Any available chair</option>
                            <option v-for="item in catalog.chairs" :key="item.id" :value="item.id">{{ item.name }}</option>
                        </select>
                    </label>
                    <button class="primary">{{ busy ? 'Checking…' : 'Show available times' }}</button>
                </fieldset>
            </form>

            <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
            <section v-if="result" class="panel" aria-labelledby="times">
                <h2 id="times">Available times</h2>
                <p v-if="!result.slots.length" role="status">No times match. Choose another date, barber, or chair.</p>
                <template v-else>
                    <p role="status">{{ result.slots.length }} {{ result.slots.length === 1 ? 'time' : 'times' }} available</p>
                    <div class="slots">
                        <button v-for="slot in result.slots" :key="slot.starts_at" type="button" class="secondary slot"
                                :aria-pressed="selected?.starts_at === slot.starts_at" @click="selected = slot">
                            {{ time(slot.starts_at) }}
                        </button>
                    </div>

                    <section v-if="selected" class="summary" aria-live="polite">
                        <h3>{{ service.name }} · {{ time(selected.starts_at) }}–{{ time(selected.ends_at) }}</h3>
                        <p>{{ money.format(service.price) }} · {{ service.minutes }} min</p>
                        <p>Barbers: {{ names('barbers', selected.barber_ids) }}</p>
                        <p>Chairs: {{ names('chairs', selected.chair_ids) }}</p>
                        <p v-if="!catalog.booking_enabled">This shop is setting up online payments.</p>
                        <div v-else class="actions">
                            <button class="primary" type="button" :disabled="busy" @click="reserve">
                                {{ busy ? 'Reserving…' : user ? 'Reserve this time' : 'Sign in to reserve' }}
                            </button>
                        </div>
                    </section>
                </template>
            </section>
        </template>
    </main>
</template>

<style>
:root { color: #182c23; background: #f3f6f2; font: 16px/1.5 system-ui, sans-serif; }
* { box-sizing: border-box; }
body { margin: 0; }
header { background: #153b2c; color: white; padding: 1rem 0; }
header a { color: inherit; font-weight: 750; text-decoration: none; }
.wrap { max-width: 56rem; width: calc(100% - 2rem); margin: auto; }
main { padding-block: clamp(1.5rem, 5vw, 3.5rem); }
h1, h2, h3, p { margin: 0; }
h1 { font-size: clamp(1.8rem, 5vw, 2.7rem); line-height: 1.15; letter-spacing: -.04em; overflow-wrap: anywhere; }
h2 { font-size: 1.25rem; margin-bottom: .6rem; }
p { color: #445c50; margin-block: .4rem; }
.shop { display: flex; gap: 1rem; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; }
.panel { padding: clamp(1rem, 4vw, 1.8rem); margin-top: 1rem; border-radius: 1rem; background: white; border: 1px solid #d8e2db; }
.lookup { max-width: 32rem; margin-inline: auto; display: grid; gap: .8rem; }
fieldset { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; padding: 0; margin: 0; border: 0; min-width: 0; }
label { display: grid; gap: .3rem; font-weight: 600; font-size: .9rem; min-width: 0; }
input, select, button { font: inherit; padding: .65rem .85rem; border-radius: .55rem; border: 1px solid #b8cbc0; min-width: 0; }
input, select { width: 100%; color: inherit; background: white; }
button { justify-self: start; cursor: pointer; font-weight: 650; }
button:disabled { cursor: wait; opacity: .65; }
.primary { background: #185a40; color: white; border-color: #185a40; }
.secondary { background: white; color: #185a40; }
.slots { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .75rem; }
.slot[aria-pressed="true"] { background: #185a40; color: white; }
.summary { margin-top: 1rem; border-radius: .65rem; background: #eaf4ed; padding: 1rem; }
.error { color: #a12630; }
@media (max-width: 38rem) { fieldset { grid-template-columns: 1fr; } }
header .nav { display: flex; gap: .75rem; align-items: center; justify-content: space-between; flex-wrap: wrap; }
header nav button { background: transparent; color: white; border-color: #719182; padding: .38rem .6rem; }
.actions { display: flex; flex-wrap: wrap; align-items: end; gap: .6rem; }
.stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: .85rem; }
.account { max-width: 34rem; }
.mb { margin-bottom: 1rem; }
.page-head { display: flex; align-items: start; justify-content: space-between; gap: .75rem; flex-wrap: wrap; }
.appointment { margin: 0; display: grid; gap: .8rem; }
.details { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: .7rem; margin: 0; }
.details dt { font-size: .85rem; color: #445c50; }
.details dd { margin: 0; font-weight: 600; }
.chip { background: #e7f1ea; border-radius: 1rem; padding: .25rem .7rem; text-transform: capitalize; }
.text-button { padding: 0; background: transparent; border: 0; color: #185a40; text-decoration: underline; }
.instructions, .feedback, .form-card { background: #eaf4ed; padding: .8rem; border-radius: .55rem; }
.instructions p { white-space: pre-wrap; overflow-wrap: anywhere; }
.feedback.error { background: #fff0f1; color: #a12630; }
.feedback.success { color: #174a35; }
.shop-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: .8rem; }
.shop-grid .panel { margin: 0; }
.shop-card { overflow-wrap: anywhere; }
.shop-card a { color: #185a40; }
.directory-search label { flex: 1 1 15rem; }
</style>
