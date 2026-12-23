import { shallowRef } from 'vue';
import { loadRules, onRulesChanged, type Rules } from '../store';

export const t = chrome.i18n.getMessage;

/** The saved rules, kept up to date with changes made anywhere else. */
export function useRules() {
	const rules = shallowRef<Rules>();
	const reload = async () => {
		rules.value = await loadRules();
	};
	onRulesChanged(reload);
	reload();
	return rules;
}
