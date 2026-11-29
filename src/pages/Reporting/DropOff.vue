<template>
  <div class="dropoff-report">
    <div class="report-controls">
      <div><h2>Hamper drop-offs</h2><p>Receipt counts and the pace of drop-offs throughout the day.</p></div>
      <div class="date-controls">
        <label for="dropoff-date">Date</label>
        <el-select id="dropoff-date" class="select-default" v-model="dateChosen" :placeholder="dateOptions.length ? 'Choose date' : 'No receipt dates'" :disabled="isLoading || !dateOptions.length" filterable>
          <el-option v-for="date in dateOptions" :key="date" :label="formatDate(date)" :value="date" />
        </el-select>
        <button class="btn btn-info" :disabled="isLoading || !activeCampaign" @click="updateReportData">{{ isLoading ? 'Loading…' : 'Refresh' }}</button>
      </div>
    </div>
    <div v-for="(message, index) in messages" :key="index" class="alert alert-danger" role="alert">{{ message.error }}</div>
    <p v-if="!isLoading && !dateOptions.length && !messages.length" class="alert alert-info">No drop-off receipts in this campaign yet.</p>
    <div class="report-summary" v-if="dateChosen">
      <div><span>Hampers received · {{ formatDate(dateChosen) }}</span><strong>{{ totalHampers }}</strong></div>
      <div><span>Busiest {{ ratePeriod }} minutes</span><strong>{{ busiestPeriod ? busiestPeriod.perMinute.toFixed(2) : '0.00' }} <small>hampers / min</small></strong><span v-if="busiestPeriod">{{ busiestPeriod.label }} · {{ busiestPeriod.count }} hampers</span></div>
    </div>
    <card :title="'Drop-offs · ' + (dateChosen ? formatDate(dateChosen) : 'Choose a date')" subTitle="Number of hampers received in each 15-minute period, not a cumulative total.">
      <p class="chart-help">Hover, tap or focus a point to see its time period and exact count.</p>
      <div class="chart-axis-label">Hampers received / 15 minutes</div>
      <div class="chart-container" @mouseover="showTooltip" @focusin="showTooltip" @click="showTooltip" @mouseleave="tooltip = null" @focusout="tooltip = null">
        <div id="chartDropOffs" class="ct-chart"></div>
        <div v-if="tooltip && tooltip.chart === 'chartDropOffs'" class="dropoff-tooltip" :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }" role="status">{{ tooltip.text }}</div>
      </div>
      <p class="chart-time-label">Receipt time (24-hour, recorded local time)</p>
    </card>
    <card title="Hampers per minute" subTitle="Fixed time periods for the selected day, including periods with no drop-offs.">
      <div class="rate-controls"><div class="period-toggle" role="group" aria-label="Average period length"><button v-for="period in [30, 60]" :key="period" type="button" :aria-pressed="ratePeriod === period" :class="{ active: ratePeriod === period }" @click="ratePeriod = period">{{ period }} minutes</button></div><p>Total hampers ÷ {{ ratePeriod }} minutes. Each hamper counts once; bags and family units do not affect the rate.</p></div>
      <div class="table-responsive" v-if="dateChosen"><table class="table rate-table"><caption class="sr-only">{{ ratePeriod }}-minute drop-off averages for {{ formatDate(dateChosen) }}</caption><thead><tr><th scope="col">Time period</th><th scope="col">Hampers received</th><th scope="col">Average hampers / minute</th></tr></thead><tbody><tr v-for="period in rateRows" :key="period.start" :class="{ 'busy-period': busiestPeriod && period.start === busiestPeriod.start }"><th scope="row">{{ period.label }} <span v-if="busiestPeriod && period.start === busiestPeriod.start" class="peak-label">Busiest</span></th><td>{{ period.count }}</td><td><strong>{{ period.perMinute.toFixed(2) }}</strong></td></tr></tbody></table></div>
      <p v-else class="text-muted">Choose a receipt date to see period averages.</p>
      <p class="small text-muted mb-0">Periods include their start time and exclude their end time. A receipt at 14:30 belongs to 14:30–15:00. Rates use the full period length, even if the period is still in progress.</p>
    </card>
    <card title="Compare drop-off days" subTitle="One line per receipt date. Hover a point to identify the day and its count.">
      <ul class="day-legend" aria-label="Chart dates"><li v-for="(date, index) in dateOptions" :key="date"><span :style="{ backgroundColor: seriesColor(index) }" aria-hidden="true"></span>{{ formatDate(date) }}</li></ul>
      <div class="chart-axis-label">Hampers received / 15 minutes</div>
      <div class="chart-container" @mouseover="showTooltip" @focusin="showTooltip" @click="showTooltip" @mouseleave="tooltip = null" @focusout="tooltip = null">
        <div id="chartAllDropOffs" class="ct-chart"></div>
        <div v-if="tooltip && tooltip.chart === 'chartAllDropOffs'" class="dropoff-tooltip" :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }" role="status">{{ tooltip.text }}</div>
      </div>
      <p class="chart-time-label">Receipt time (24-hour, recorded local time)</p>
    </card>
  </div>
</template>
<script>
import { getReceivedDates } from './reportDates';
import { periodCounts, timeBounds, timeLabel } from './dropoffStats';
import { listFamilies } from '@/api/families.api';
import { Select, Option } from 'element-ui';

export default {
  components: { [Select.name]: Select, [Option.name]: Option },
  data() {
    return { $Chartist: null, dateChosen: '', ratePeriod: 30, totalHampers: 0, familiesData: [], messages: [], isLoading: true, tooltip: null, requestId: 0, loadId: 0 };
  },
  computed: {
    activeCampaign() { return this.$store.getters.getActiveCampaign; },
    dropOffFamilies() { return this.familiesData.filter(family => family?.receiveStatus !== 'direct-hamper' && family?.status !== 'deleted'); },
    dateOptions() { return getReceivedDates(this.dropOffFamilies); },
    rateRows() { return periodCounts(this.dropOffFamilies, this.getSelectedDateString(), this.ratePeriod, timeBounds(this.dropOffFamilies)); },
    busiestPeriod() { return this.rateRows.reduce((best, period) => period.count > 0 && (!best || period.perMinute > best.perMinute) ? period : best, null); },
  },
  watch: {
    dateChosen() { this.initDropOffsChart(); },
    activeCampaign() { this.updateReportData(); },
  },
  methods: {
    formatDate(date) { return `${date.slice(6, 8)}/${date.slice(4, 6)}/${date.slice(0, 4)}`; },
    getSelectedDateString() { return this.dateChosen ? `${this.dateChosen.slice(0, 4)}-${this.dateChosen.slice(4, 6)}-${this.dateChosen.slice(6, 8)}` : null; },
    seriesColor(index) { return ['#087849', '#2167b2', '#ba4938', '#8a4baf', '#916000', '#007d86', '#ad3378', '#526d32'][index % 8]; },
    buildEmptyTimeSeries() { const bounds = timeBounds(this.dropOffFamilies); return Array((bounds.end - bounds.start) / 15).fill(0); },
    buildDropoffLabels() { const bounds = timeBounds(this.dropOffFamilies); return this.buildEmptyTimeSeries().map((_, index) => timeLabel(bounds.start + index * 15)); },
    showTooltip(event) {
      const point = event.target.closest?.('[data-dropoff-label]');
      if (!point) { this.tooltip = null; return; }
      const container = event.currentTarget;
      const bounds = container.getBoundingClientRect();
      const position = point.getBoundingClientRect();
      this.tooltip = { text: point.getAttribute('data-dropoff-label'), chart: container.querySelector('.ct-chart').id,
        x: Math.max(8, Math.min(position.left - bounds.left, container.clientWidth - 245)), y: Math.max(0, position.top - bounds.top - 60) };
    },
    drawChart(selector, values, dates, chartKey) {
      this[chartKey]?.detach?.();
      const labels = this.buildDropoffLabels();
      const bounds = timeBounds(this.dropOffFamilies);
      const chart = this.$Chartist.Line(selector, { labels, series: values }, {
        height: '300px', low: 0, showPoint: true, lineSmooth: false,
        chartPadding: { top: 15, right: 35, bottom: 5, left: 10 },
        axisX: { showGrid: true, labelInterpolationFnc: (label, index) => index % 4 === 0 ? label : '' },
        axisY: { onlyInteger: true, scaleMinSpace: 25, offset: 40 },
      }, [['screen and (max-width: 600px)', { axisX: { labelInterpolationFnc: (label, index) => index % 8 === 0 ? label : '' } }]]);
      this[chartKey] = chart;
      chart?.on?.('draw', data => {
        if (data.type === 'line' || data.type === 'point') data.element.attr({ style: `stroke: ${this.seriesColor(data.seriesIndex)}; ${data.type === 'line' ? 'stroke-dasharray: ' + (data.seriesIndex >= 8 ? '6 4' : 'none') + ';' : ''}` });
        if (data.type !== 'point') return;
        const start = bounds.start + data.index * 15;
        const date = dates[data.seriesIndex];
        const text = `${date ? this.formatDate(date) + ' · ' : ''}${timeLabel(start)}–${timeLabel(start + 15)}: ${data.value.y} ${data.value.y === 1 ? 'hamper' : 'hampers'}`;
        data.element.attr({ 'data-dropoff-label': text, 'aria-label': text, tabindex: 0, role: 'img' });
      });
    },
    async fetchFamilies(force = false) {
      if (!force && this.familiesData.length) return;
      const campaignId = this.activeCampaign;
      const requestId = ++this.requestId;
      const res = await listFamilies(campaignId);
      if (campaignId !== this.activeCampaign || requestId !== this.requestId) return false;
      if (!Array.isArray(res?.data)) throw new Error('Unable to load drop-off receipts. Please try again.');
      this.familiesData = res.data;
    },
    async initDropOffsChart() {
      if (!this.$Chartist) return;
      this.tooltip = null;
      const selected = this.getSelectedDateString();
      const counts = selected ? periodCounts(this.dropOffFamilies, selected, 15, timeBounds(this.dropOffFamilies)).map(period => period.count) : this.buildEmptyTimeSeries();
      this.totalHampers = counts.reduce((sum, count) => sum + count, 0);
      this.drawChart('#chartDropOffs', [counts], [this.dateChosen], '_selectedChart');
    },
    async initAllDropOffsChart() {
      if (!this.$Chartist) return;
      const values = this.dateOptions.map(date => periodCounts(this.dropOffFamilies, `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`, 15, timeBounds(this.dropOffFamilies)).map(period => period.count));
      this.drawChart('#chartAllDropOffs', values, this.dateOptions, '_allChart');
    },
    async initCharts() {
      const campaignId = this.activeCampaign;
      const loaded = await this.fetchFamilies(true);
      if (loaded === false || campaignId !== this.activeCampaign) return;
      if (!this.dateOptions.includes(this.dateChosen)) this.dateChosen = this.dateOptions[0] || '';
      await this.initDropOffsChart();
      await this.initAllDropOffsChart();
    },
    async updateReportData() {
      if (!this.$Chartist) return;
      const campaignId = this.activeCampaign;
      const loadId = ++this.loadId;
      this.requestId++;
      this.familiesData = []; this.dateChosen = ''; this.totalHampers = 0; this.messages = []; this.tooltip = null;
      if (!campaignId) { this.isLoading = false; this._selectedChart?.detach?.(); this._allChart?.detach?.(); return; }
      this.isLoading = true;
      try { await this.initCharts(); }
      catch (_) { if (loadId === this.loadId && campaignId === this.activeCampaign) this.messages = [{ error: 'Unable to load drop-off receipts. Please try again.' }]; }
      finally { if (loadId === this.loadId && campaignId === this.activeCampaign) this.isLoading = false; }
    },
  },
  async mounted() {
    if (!await this.userInGroup('admin')) { this.isLoading = false; return; }
    const chartist = await import('chartist');
    this.$Chartist = chartist.default || chartist;
    await this.updateReportData();
  },
  beforeDestroy() { this.loadId++; this.requestId++; this._selectedChart?.detach?.(); this._allChart?.detach?.(); },
};
</script>
<style scoped>
.report-controls, .date-controls { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin-bottom: 20px; }
.date-controls { margin-bottom: 0; }
.report-controls h2 { font-size: 26px; margin: 0 0 8px; }
.report-controls p, .rate-controls p { color: #65736c; font-size: 13px; margin: 0; }
.date-controls label { margin: 0; }
.date-controls .btn { margin: 0; }
.report-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
.report-summary > div { background: #fff; border: 1px solid #e1e7e3; border-radius: 10px; padding: 20px 24px; }
.report-summary span { display: block; font-size: 12px; color: #65736c; }
.report-summary strong { display: block; font-size: 30px; color: #087849; margin: 6px 0; }
.report-summary small { font-size: 13px; font-weight: 400; }
.chart-container { position: relative; }
.chart-help, .chart-axis-label, .chart-time-label { font-size: 12px; color: #65736c; }
.chart-help { margin: 0 0 12px; }
.chart-time-label { text-align: center; margin: 8px 0 0; }
.chart-axis-label { margin-bottom: 8px; font-weight: 600; }
.dropoff-tooltip { position: absolute; z-index: 5; width: 235px; max-width: calc(100% - 16px); padding: 10px 12px; background: #243a2d; color: #fff; font-size: 12px; line-height: 1.6; border-radius: 6px; pointer-events: none; box-shadow: 0 3px 10px #0002; }
.chart-container ::v-deep .ct-point { stroke-width: 8px; cursor: pointer; }
.chart-container ::v-deep .ct-point:hover, .chart-container ::v-deep .ct-point:focus { stroke-width: 14px; outline: none; }
.chart-container ::v-deep .ct-line { stroke-width: 2px; }
.day-legend { display: flex; flex-wrap: wrap; gap: 10px 20px; padding: 0; margin: 0 0 20px; list-style: none; font-size: 12px; }
.day-legend li { display: flex; align-items: center; gap: 7px; }
.day-legend span { width: 18px; height: 4px; display: inline-block; border-radius: 2px; }
.rate-controls { display: flex; align-items: center; gap: 20px; margin-bottom: 18px; }
.period-toggle { display: inline-flex; border: 1px solid #cbd9d0; border-radius: 7px; overflow: hidden; flex-shrink: 0; }
.period-toggle button { border: 0; background: #fff; color: #476252; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.period-toggle .active { color: #fff; background: #087849; }
.rate-table { font-size: 13px; }
.rate-table th, .rate-table td { padding: 12px; }
.rate-table tbody th { font-weight: 400; }
.busy-period { background: #eff7f2; }
.peak-label { background: #dceee2; color: #17683d; border-radius: 10px; padding: 3px 8px; font-size: 10px; margin-left: 8px; }
@media (max-width: 900px) { .report-controls, .rate-controls { align-items: flex-start; flex-direction: column; } }
@media (max-width: 600px) { .date-controls { flex-wrap: wrap; } .report-summary { grid-template-columns: 1fr; gap: 12px; } }
</style>
