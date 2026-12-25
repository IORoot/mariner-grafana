<script setup>
import { data } from './changelog.data.mts';
import { data as versions } from './versions.data.mts';
</script>

# Changelog

What changed in each version of Mariner for Grafana. The current release is panel version {{ versions.panel }}, which draws with Mariner.js {{ versions.marinerJs }}.

<div v-html="data"></div>
