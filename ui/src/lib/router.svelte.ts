// Routes live after the "#", because LedFx serves the UI at / only.
import type {
	DeviceId,
	HubId,
	IntegrationId,
	PlaylistId,
	VenueId,
	VirtualId
} from '$lib/api/types';
import { hasUnsaved } from '$lib/state/unsaved';

export type Route =
	| { name: 'lights' }
	| { name: 'colors' }
	| { name: 'light'; id: VirtualId }
	| { name: 'light-settings'; id: VirtualId }
	| { name: 'light-layout'; id: VirtualId }
	| { name: 'own-effects'; id?: VirtualId }
	| { name: 'effect-editor'; id: VirtualId; effect: string }
	| { name: 'scenes' }
	| { name: 'playlist'; id: PlaylistId }
	| { name: 'venues' }
	| { name: 'venue'; id: VenueId }
	| { name: 'audio' }
	| { name: 'now-playing' }
	| { name: 'sound-server'; id: string }
	| { name: 'add-sound-server'; type?: string }
	| { name: 'devices' }
	| { name: 'device'; id: DeviceId }
	| { name: 'hub'; id: HubId }
	| { name: 'add-device'; type?: string }
	| { name: 'explore' }
	| { name: 'settings' }
	| { name: 'log' }
	| { name: 'about' }
	| { name: 'integration'; id: IntegrationId }
	| { name: 'add-integration'; type?: string }
	| { name: 'not-found' };
export type Address = Exclude<Route, { name: 'not-found' }>;

/**
 * #/section, with a value for each of its params after it: #/section/param. An id can be any text, so what isn't an id never shares a section
 * with one: a device made by an older LedFx may be called "add".
 */
const PARAMS = ['id', 'type', 'effect'] as const;
const ROUTES: { name: Address['name']; section: string; params?: (typeof PARAMS)[number][] }[] = [
	{ name: 'lights', section: '' },
	{ name: 'colors', section: 'colors' },
	{ name: 'light', section: 'lights', params: ['id'] },
	{ name: 'light-settings', section: 'light-settings', params: ['id'] },
	{ name: 'light-layout', section: 'light-layout', params: ['id'] },
	{ name: 'own-effects', section: 'own-effects' },
	{ name: 'own-effects', section: 'own-effects', params: ['id'] },
	{ name: 'effect-editor', section: 'effect-editor', params: ['id', 'effect'] },
	{ name: 'scenes', section: 'scenes' },
	{ name: 'playlist', section: 'playlists', params: ['id'] },
	{ name: 'venues', section: 'pads' },
	{ name: 'venue', section: 'pads', params: ['id'] },
	{ name: 'audio', section: 'audio' },
	{ name: 'now-playing', section: 'now-playing' },
	{ name: 'sound-server', section: 'sound-servers', params: ['id'] },
	{ name: 'add-sound-server', section: 'add-sound-server' },
	{ name: 'add-sound-server', section: 'add-sound-server', params: ['type'] },
	{ name: 'explore', section: 'explore' },
	{ name: 'settings', section: 'settings' },
	{ name: 'log', section: 'log' },
	{ name: 'about', section: 'about' },
	{ name: 'integration', section: 'integrations', params: ['id'] },
	{ name: 'add-integration', section: 'add-integration' },
	{ name: 'add-integration', section: 'add-integration', params: ['type'] },
	{ name: 'devices', section: 'devices' },
	{ name: 'device', section: 'devices', params: ['id'] },
	{ name: 'hub', section: 'hubs', params: ['id'] },
	{ name: 'add-device', section: 'add-device' },
	{ name: 'add-device', section: 'add-device', params: ['type'] }
];

/**
 * Where a bookmark of LedFx 2's page leads, by its section, which that page took in any case. What this
 * page has nothing for leads to the start, as does a light: its id is another one since LedFx 3.
 */
const OLD_SECTIONS: Record<string, { to: Address; hasMore?: true }> = {
	home: { to: { name: 'lights' } },
	devices: { to: { name: 'lights' } },
	device: { to: { name: 'lights' }, hasMore: true },
	graph: { to: { name: 'lights' }, hasMore: true },
	scenes: { to: { name: 'scenes' } },
	playlists: { to: { name: 'scenes' } },
	integrations: { to: { name: 'settings' } },
	settings: { to: { name: 'settings' } },
	visualiser: { to: { name: 'lights' } },
	reactflow: { to: { name: 'lights' } },
	yzflow: { to: { name: 'lights' } },
	user: { to: { name: 'lights' } },
	connect: { to: { name: 'lights' }, hasMore: true }
};

export function parseRoute(hash: string): Route {
	try {
		const [section = '', ...values] = hash
			.replace(/^#?\/?/, '')
			.replace(/\?.*/, '') // Only LedFx 2's page had these: #/Settings?...
			.split('/')
			.map(decodeURIComponent);
		const route = ROUTES.find(
			({ section: each, params = [] }) => each === section && params.length === values.length
		);
		if (route && !values.includes('')) {
			const params = route.params?.map((param, at) => [param, values[at]]) ?? [];
			return { name: route.name, ...Object.fromEntries(params) } as Route;
		}
		const old = section.toLowerCase();
		if (Object.hasOwn(OLD_SECTIONS, old)) {
			const { to, hasMore } = OLD_SECTIONS[old]!;
			if (hasMore || values.length === 0) return to;
		}
	} catch {
		// Not percent-encoded text: no link of ours.
	}
	return { name: 'not-found' };
}

export function href(address: Address): string {
	const values: { name: string } & { [Param in (typeof PARAMS)[number]]?: string } = address;
	const given = PARAMS.filter((param) => values[param]);
	const { section, params = [] } = ROUTES.find(
		(each) => each.name === address.name && (each.params ?? []).length === given.length
	)!;
	return `#/${[section, ...params.map((param) => encodeURIComponent(values[param]!))].join('/')}`;
}

/** The pages that need nothing to be named. */
export const PLAIN_PAGES = ROUTES.filter(({ params }) => !params).map(({ name }) => name);

/** Goes to a page. replace: the one before it is no use to come back to, so nothing is asked. */
export function goTo(address: Address, { replace = false } = {}): void {
	if (replace) router.replace(address);
	else location.hash = href(address);
}

/**
 * Also keeps somebody on a page with unsaved changes. Each entry of the history gets its place in it, so
 * that a step that is refused can be taken back, which leaves the history as it was.
 */
class Router {
	current = $state.raw<Route>(parseRoute(location.hash));
	/** A step that waits for an answer: how many entries it went. */
	leaving = $state<number>();
	#place: number = history.state?.place ?? 0;
	#hash = location.hash;
	#allowed = false;

	constructor() {
		history.replaceState({ place: this.#place }, '');
		window.addEventListener('popstate', () => this.#arrive());
		window.addEventListener('beforeunload', (event) => {
			if (hasUnsaved()) event.preventDefault();
		});
	}

	replace(address: Address): void {
		history.replaceState(history.state, '', href(address));
		this.#show();
	}

	stay(): void {
		this.leaving = undefined;
	}

	leave(): void {
		if (this.leaving === undefined) return;
		this.#allowed = true;
		history.go(this.leaving);
		this.leaving = undefined;
	}

	#arrive(): void {
		const isSame = location.hash === this.#hash;
		// An entry without a place is new, and comes after the one we were on. Or it is that one: a link
		// to the page it is on takes the place away, in Firefox without telling.
		const place: number = history.state?.place ?? this.#place + (isSame ? 0 : 1);
		history.replaceState({ place }, '');
		const step = place - this.#place;
		if (isSame) {
			// The same page, as after a step was taken back.
			this.#place = place;
		} else if (!this.#allowed && step && hasUnsaved()) {
			this.leaving = step;
			history.go(-step);
		} else {
			this.#place = place;
			this.#show();
		}
	}

	#show(): void {
		this.#allowed = false;
		this.leaving = undefined;
		this.#hash = location.hash;
		this.current = parseRoute(location.hash);
		window.scrollTo(0, 0);
	}
}

export const router = new Router();
