<template>
  <div class="row families-list">
    <div class="col-12" v-if="messages && messages.length">
      <l-alert type="danger" v-for="m in messages" :key="m">
        <span> {{ getErrorMessage(m) }}</span>
      </l-alert>
    </div>
    <div class="col-12">
      <el-dialog
        center
        title="Nominate Family"
        :visible.sync="modals.create"
        width="80%"
      >
        <FamilyAdd
          :key="createKey"
          :orgRef="`${orgRef}`"
          :nominatorRef="`${nominatorRef}`"
          :nominatorId="currentNominator ? currentNominator.GSI2PK : ''"
          :hamperCount="familyCount"
          :nominatorsFamilies="nominatorsFamilies"
          :allFamilies="tableData"
          :allNominators="allNominators"
          @saveFamilies="saveFamilies"
          z-index="1050"
        />
      </el-dialog>
      <el-dialog
        center
        title="Edit Nominated Family"
        :visible.sync="modals.update"
        width="80%"
      >
        <FamilyAdd
          :key="createKey"
          :orgRef="`${orgRef}`"
          :organisationId="organisationId"
          :nominatorRef="`${nominatorRef}`"
          :nominatorId="currentNominator ? currentNominator.GSI2PK : ''"
          :hamperCount="familyCount"
          :nominatorsFamilies="nominatorsFamilies"
          :allFamilies="tableData"
          :allNominators="allNominators"
          :familyData="editFamilyData"
          saveType="update"
          @saveFamilies="saveFamilies"
          z-index="1050"
        />
      </el-dialog>
      <el-dialog
        center
        title="Split Families"
        :visible.sync="modals.split"
        width="80%"
      >
        <FamilySplit
          :key="createKey"
          :orgRef="`${orgRef}`"
          :nominatorRef="`${nominatorRef}`"
          :nominatorId="currentNominator ? currentNominator.GSI2PK : ''"
          :hamperCount="familyCount"
          :allFamilies="tableData"
          :allNominators="allNominators"
          :familyData="familyData"
          @splitFamilies="doSplitFamilies"
          @close="modals.split = false"
          z-index="1050"
        />
      </el-dialog>
      <ListingsPage
        :paginateOptions="pagination"
        :listingsData="listingsData"
        :options="listingsOptions"
        listingsType="families"
        @editItem="handleEdit"
        @deleteItem="handleDelete"
        :customActions="getCustomActions"
        :bulkActions="getBulkActions"
        @handleCustomAction="handleCustomAction"
        @handleBulkAction="handleBulkAction"
        @downloadCSV="downloadCSV"
        @updateSearch="updateSearch"
        :dataLoading="isLoading"
      >
        <template v-slot:header>
          <button
            type="submit"
            class="btn btn-info btn-fill btn-wd pull-right"
            @click.prevent="
              createKey = !createKey;
              openModal('create');
            "
            v-if="!isLoading && options.create && maxFamilysCheck"
          >
            Add Family
          </button>
          {{ heading }} ({{ listingsData.length }})
          <p class="small" v-if="getSubHeading" v-html="getSubHeading" />
        </template>
        <template v-slot:filters>
          <div class="col-12 col-md-3">
            <span class="text-muted small d-block py-1 px-2">Family Size</span>
            <el-select
              class="select-default w-100"
              :class="[
                {
                  'filter-active': isFilterActive(filters.familySize),
                },
              ]"
              v-model="filters.familySize"
              @change="filtersChanged()"
              placeholder="familySize"
              autocomplete="off"
              data-lpignore="true"
              data-form-type="other"
            >
              <el-option
                class="select-default"
                v-for="item in filters.familySizeOptions"
                :key="item"
                :label="item"
                :value="item"
              >
              </el-option>
            </el-select>
          </div>
          <div class="col-12 col-md-3">
            <span class="text-muted small d-block py-1 px-2"
              >Additional Information Supplied</span
            >
            <el-select
              class="select-default w-100"
              :class="[
                {
                  'filter-active': isFilterActive(
                    filters.hasAdditionalInformation
                  ),
                },
              ]"
              v-model="filters.hasAdditionalInformation"
              @change="filtersChanged()"
              placeholder="hasAdditionalInformation"
              autocomplete="off"
              data-lpignore="true"
              data-form-type="other"
            >
              <el-option
                class="select-default"
                v-for="item in filters.hasAdditionalInformationOptions"
                :key="item"
                :label="item"
                :value="item"
              >
              </el-option>
            </el-select>
          </div>
          <div class="col-12 col-md-3"></div>
          <div class="col-12 col-md-3">
            <span class="text-muted small d-block py-1 px-2">Sort By</span>
            <el-select
              class="select-default w-100"
              v-model="filters.sort"
              @change="filtersChanged()"
              placeholder="Sort By"
              autocomplete="off"
              data-lpignore="true"
              data-form-type="other"
            >
              <el-option
                class="select-default"
                v-for="item in filters.sortOptions"
                :key="item"
                :label="item"
                :value="item"
              >
              </el-option>
            </el-select>
          </div>
          <div class="col-12 col-md-3">
            <span class="text-muted small d-block py-1 px-2"
              >Allocation Status</span
            >
            <el-select
              class="select-default w-100"
              :class="[
                {
                  'filter-active': isFilterActive(filters.allocationStatus),
                },
              ]"
              v-model="filters.allocationStatus"
              @change="filtersChanged()"
              placeholder="allocationStatus"
              autocomplete="off"
              data-lpignore="true"
              data-form-type="other"
            >
              <el-option
                class="select-default"
                v-for="item in filters.allocationStatusOptions"
                :key="item"
                :label="item"
                :value="item"
              >
              </el-option>
            </el-select>
          </div>
          <div class="col-12 col-md-3">
            <span class="text-muted small d-block py-1 px-2"
              >Dropoff Status</span
            >
            <el-select
              class="select-default w-100"
              :class="[
                {
                  'filter-active': isFilterActive(filters.dropoffStatus),
                },
              ]"
              v-model="filters.dropoffStatus"
              @change="filtersChanged()"
              placeholder="allocationStatus"
              autocomplete="off"
              data-lpignore="true"
              data-form-type="other"
            >
              <el-option
                class="select-default"
                v-for="item in filters.dropoffStatusOptions"
                :key="item"
                :label="item"
                :value="item"
              >
              </el-option>
            </el-select>
          </div>
          <div class="col-12 col-md-3" v-if="allNominators.length > 1">
            <span class="text-muted small d-block py-1 px-2">Nominator</span>
            <el-select
              class="select-default w-100"
              :class="[
                {
                  'filter-active': isFilterActive(filters.nominatorId),
                },
              ]"
              v-model="filters.nominatorId"
              @change="filtersChanged()"
              placeholder="Nominator"
              autocomplete="off"
              data-lpignore="true"
              data-form-type="other"
            >
              <el-option
                class="select-default"
                v-for="nominator in allNominators"
                :key="nominator.requestId"
                :label="nominator.fullName"
                :value="nominator.requestId"
              >
              </el-option>
            </el-select>
          </div>
        </template>
      </ListingsPage>
    </div>
  </div>
</template>
<script>
import Vue from "vue";
import { Dialog, MessageBox, Select, Option } from "element-ui";
import {
  markDirectHampersBulk,
  markDirectHamper,
  listFamilies,
  deleteFamily,
} from "@/api/families.api";
import { fixReferences } from "@/api/users.api";
import { getPlatformData } from "@/services/campaignData";

import ListingsPage from "@/components/Cards/ListingsPage.vue";
import FamilyAdd from "@/components/Modals/FamilyAdd.vue";
import FamilySplit from "@/components/Modals/FamilySplit.vue";
import LAlert from "src/components/Alert";
import Swal from "sweetalert2";

Vue.prototype.$confirm = MessageBox.confirm;
import moment from "moment";

import { createFamilyDetail } from "src/util/common";

window.EventBus = new Vue({
  methods: {
    emit(payload) {
      this.$emit("$EventBusEvent", payload);
    },
  },
});

Vue.prototype.$confirm = MessageBox.confirm;

export default {
  components: {
    [Dialog.name]: Dialog,
    [Select.name]: Select,
    [Option.name]: Option,
    LAlert,
    ListingsPage,
    FamilyAdd,
    FamilySplit,
  },
  props: {
    listKey: {
      type: String,
      default: "",
    },
    heading: {
      type: String,
      default: "Families",
    },
    subHeading: {
      type: String,
      default: "",
    },
    data: {
      type: Array || null,
      default: null,
    },
    organisationId: {
      type: String,
      default: "",
    },
    organisation: {
      type: Object,
      default: () => ({}),
    },
    nominator: {
      type: Object,
      default: () => ({}),
    },
    allNominators: {
      type: Array,
      default: () => [],
    },
    paginateOptions: {
      type: Object,
      default: () => ({
        perPage: 50,
        perPageOptions: [25, 50, 100, 150, 200],
      }),
    },
    searchKeys: {
      type: Array,
      default: () => ["reference", "familyDetail", "nominatorDetail", "donorEmail"],
    },
    options: {
      type: Object,
      default: () => ({
        create: false,
        update: true,
        delete: true,
        download: true,
        authorise: false,
        resetReferences: false,
        splitFamily: true,
        directHamper: true,
        showDonor: true,
        highlight: {
          unauthorised: false,
          admin: false,
        },
      }),
    },
    customActions: {
      type: Array,
      default: () => [],
    },
    bulkActions: {
      type: Array,
      default: () => [],
    },
  },
  watch: {
    async data() {
      this.isLoading = true;
      await this.getFamilyData();
      this.isLoading = false;
    },
    allNominators(newVal) {
      this.allNominatorsData = newVal;
    },
    async platformData() {
      this.isLoading = true;
      await this.getFamilyData();
      this.isLoading = false;
    },
  },
  data() {
    const tableColumns = [
      {
        prop: "reference",
        label: "Hamper ID",
        minWidth: 125,
      },
      {
        prop: "nominatorDetail",
        label: "Worker Details",
        html: true,
        minWidth: 250,
      },
      {
        prop: "familyDetail",
        label: "Family Detail",
        html: true,
        minWidth: 150,
      },
      {
        prop: "totalUnit",
        label: "Family Unit",
        minWidth: 60,
      },
    ];
    if (this.userInGroup("admin")) {
      tableColumns.push({
        prop: "bagsReceived",
        label: "Bags",
        minWidth: 50,
      });
    }
    if (this.options.showDonor && this.userInGroup("admin")) {
      tableColumns.push({
        prop: "donorDetail",
        label: "Donor Detail",
        html: true,
        minWidth: 250,
      });
    }
    const savedFilters = this.$store.getters.getGenericData(
      `familiesFilters${this.listKey}`
    );
    return {
      searchResults: [],
      isLoading: true,
      createKey: 0,
      messages: [],
      modals: {
        create: false,
        update: false,
        split: false,
      },
      editFamilyData: [],
      tableData: [],
      markingDirect: false,
      allNominatorsData: [],
      allDonorsData: [],
      familyMemberData: [],
      duplicateReferences: [],
      familyData: {},
      currentNominator: {},
      fallBackSubHeading: "",
      pagination: {
        perPage: this.paginateOptions.perPage ?? 50,
        currentPage: 1,
        perPageOptions: this.paginateOptions.perPageOptions ?? [5, 10, 25, 50],
        total: 0,
      },
      filters: {
        nominatorId: "All",
        bounced: savedFilters?.bounced ? savedFilters.bounced : "All",
        bouncedOptions: ["All", "Yes", "No"],
        familySize: savedFilters?.familySize ? savedFilters.familySize : "All",
        familySizeOptions: [
          "All",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "10+",
        ],
        allocationStatus: savedFilters?.allocationStatus
          ? savedFilters.allocationStatus
          : "All",
        allocationStatusOptions: [
          "All",
          "Allocated",
          "Allocated - Confirmed",
          "Allocated - Unconfirmed",
          "Unallocated",
        ],
        dropoffStatus: savedFilters?.dropoffStatus
          ? savedFilters.dropoffStatus
          : "All",
        dropoffStatusOptions: ["All", "Awaiting", "Dropped Off", "Direct", "Not Direct"],
        hasAdditionalInformation: savedFilters?.hasAdditionalInformation
          ? savedFilters.hasAdditionalInformation
          : "All",
        hasAdditionalInformationOptions: [
          "All",
          "Has Additional Info",
          "No Info",
        ],
        sort: savedFilters?.sort ? savedFilters.sort : "Reference A-Z",
        sortOptions: [
          "Reference A-Z",
          "Reference Z-A",
          "Newest First",
          "Oldest First",
        ],
      },
      listingsOptions: {
        columns: tableColumns,
        searchKeys: this.searchKeys,
        create: false, // this.options?.create ? this.options.create : false,
        edit: this.options?.update ? this.options.update : false,
        delete: this.options?.delete ? this.options.delete : false,
        download: this.options?.download ? this.options.download : false,
        authorise: this.options?.authorise ? this.options.authorise : false,
        highlight: this.options?.highlight ? this.options.update : {},
        search: this.options?.search ? this.options.search : true,
      },
      orgFamiliesTotal: this.organisation?.familiesTotal
        ? this.organisation.familiesTotal
        : 0,
    };
  },
  computed: {
    unauthorisedNominators() {
      return Object.values(this.model.nominators)
        .filter((n) => n.status != "Approved")
        .map((n) => n.requestId);
    },
    getAllNominators() {
      return this.allNominatorsData;
    },
    orgRef() {
      return `${this.organisation?.reference}`;
    },
    nominatorRef() {
      let nominatorReference = "";
      if (this.currentNominator?.nominatorDetails?.reference) {
        nominatorReference = this.currentNominator.nominatorDetails.reference;
      } else {
        if (this.allNominatorsData.length) {
          const nominator = this.allNominatorsData.find(
            (n) => n.requestId === this.familyData.nominatorId
          );
          if (nominator?.nominatorDetails?.reference) {
            nominatorReference = nominator.nominatorDetails.reference;
          }
        }
      }
      return `${nominatorReference}`;
    },
    hamperRef() {
      return `${this.orgRef}${this.nominatorRef}`;
    },
    maxFamilysCheck() {
      return (
        this.userInGroup("admin") ||
        this.organisation.familiesLimit <= 0 ||
        this.orgFamiliesTotal < this.organisation.familiesLimit
      );
    },
    familyCount() {
      return this.tableData.filter(
        (f) => f.nominatorId == this?.currentNominator?.GSI2PK
      ).length;
    },
    nominatorsFamilies() {
      return this.tableData.filter(
        (f) => f.nominatorId == this?.currentNominator?.GSI2PK
      );
    },
    getSubHeading() {
      if (this.subHeading) {
        return this.subHeading;
      }
      return this.fallBackSubHeading;
    },
    listingsData() {
      let result = this?.tableData ? this.tableData : [];

      const pData = this.$store.getters.getPlatformData;
      result.map((f) => {
        f.authorised = pData?.nominators
          ? pData.nominators.find((n) => n?.GSI2PK === f?.nominatorId)
              ?.status === "Approved" ?? false
          : false;
        return f;
      });
      if (result.length) {
        if (this.filters.familySize && this.filters.familySize != "All") {
          result = result.filter((d) =>
            this.filters.familySize != "10+"
              ? d.totalUnit == this.filters.familySize
              : d.totalUnit >= 10
          );
        }
        if (this.filters.nominatorId && this.filters.nominatorId != "All") {
          result = result.filter(
            (d) => d.nominatorId === this.filters.nominatorId
          );
        }

        if (
          this.filters.hasAdditionalInformation &&
          this.filters.hasAdditionalInformation != "All"
        ) {
          result = result.filter((d) => d.familyDetail.indexOf("Info:") !== -1);
        }

        if (
          this.filters.allocationStatus &&
          this.filters.allocationStatus != "All"
        ) {
          let allowedStatuses = [];
          switch (this.filters.allocationStatus.toLowerCase()) {
            case "allocated":
              allowedStatuses = [
                "allocated-sent",
                "allocated-unconfirmed",
                "allocated-confirmed",
              ];
              break;
            case "allocated - confirmed":
              allowedStatuses = ["allocated-confirmed"];
              break;
            case "allocated - unconfirmed":
              allowedStatuses = ["allocated-unconfirmed"];
              break;
            case "unallocated":
            default:
              allowedStatuses = ["", "unallocated"];
              break;
          }
          result = result.filter((d) => allowedStatuses.includes(d.status));
        }

        if (this.filters.dropoffStatus && this.filters.dropoffStatus != "All") {
          let allowedReceiveStatuses = [];
          switch (this.filters.dropoffStatus.toLowerCase()) {
            case "direct":
              allowedReceiveStatuses = ["direct-hamper"];
              break;
            case "dropped off":
              allowedReceiveStatuses = ["hamper-received"];
              break;
            case "awaiting":
            default:
              allowedReceiveStatuses = [""];
              break;
          }
          result = result.filter((d) => {
            if (this.filters.dropoffStatus.toLowerCase() === "not direct") {
              return d?.receiveStatus !== "direct-hamper";
            }
            return allowedReceiveStatuses.length
              ? allowedReceiveStatuses.includes(d?.receiveStatus)
              : false;
          });
        }
      }

      if (this.filters.sort) {
        if (this.filters.sort === "Reference A-Z") {
          result.sort((a, b) =>
            b.reference < a.reference ? 1 : a.reference < b.reference ? -1 : 0
          );
        }

        if (this.filters.sort === "Reference Z-A") {
          result.sort((a, b) =>
            b.reference > a.reference ? 1 : a.reference > b.reference ? -1 : 0
          );
        }

        if (this.filters.sort === "Newest First") {
          result.sort((a, b) =>
            a.dateAddedSort < b.dateAddedSort
              ? 1
              : b.dateAddedSort < a.dateAddedSort
              ? -1
              : 0
          );
        }

        if (this.filters.sort === "Oldest First") {
          result.sort((a, b) =>
            a.dateAddedSort > b.dateAddedSort
              ? 1
              : b.dateAddedSort > a.dateAddedSort
              ? -1
              : 0
          );
        }
      }

      return result;
    },
    getCustomActions() {
      const propCustomActions = [...this.customActions];
      if (
        !this.organisationId &&
        !propCustomActions.find((ca) => ca.emit === "viewOrganisation")?.emit
      ) {
        propCustomActions.push({
          emit: "viewOrganisation",
          type: "icon",
          icon: "nc-icon nc-istanbul",
          class: "btn-primary",
          text: "View Organisation",
        });
      }
      if (this.userInGroup("admin")) {
        if (
          this.options.directHamper &&
          !propCustomActions.some((action) => action.emit === "directHamper")
        ) {
          propCustomActions.push({
            emit: "directHamper",
            type: "icon",
            icon: "nc-icon nc-delivery-fast",
            class: "btn-primary",
            text: "Received Direct",
          });
        }
        if (
          this.options.resetReferences &&
          !propCustomActions.find((ca) => ca.emit === "resetReferences")?.emit
        ) {
          propCustomActions.push({
            emit: "resetReferences",
            type: "icon",
            icon: "nc-icon nc-ruler-pencil",
            class: "btn-warning",
            text: "Reset References",
          });
        }
        if (
          this.options.splitFamily &&
          !propCustomActions.find((ca) => ca.emit === "splitFamily")?.emit
        ) {
          propCustomActions.push({
            emit: "splitFamily",
            type: "icon",
            icon: "nc-icon nc-vector",
            class: "btn-info",
            text: "Split Family",
          });
        }
      }
      return propCustomActions;
    },
    getBulkActions() {
      const propBulkActions = this.bulkActions;
      if (
        this.userInGroup("admin") &&
        !propBulkActions.find((ca) => ca.emit === "markDirect")?.emit
      ) {
        propBulkActions.push({
          emit: "markDirect",
          text: "Mark Direct",
        });
      }
      return propBulkActions;
    },
    platformData() {
      return this.$store.getters?.getPlatformData ?? {};
    },
  },
  methods: {
    isFilterActive(value) {
      return value !== "All" && value != "";
    },
    buildCsvFilename() {
      const parts = [];

      // Base: org ref (if present) + families-list
      if (this.organisation.reference) {
        parts.push(this.organisation.reference);
      }
      parts.push("families-list");

      const slug = (str) =>
        String(str)
          .trim()
          .toLowerCase()
          .replace(/\+/g, "plus") // 10+ → 10plus
          .replace(/\s+/g, "-") // spaces → dashes
          .replace(/[^a-z0-9-]/g, ""); // strip anything weird

      const f = this.filters || {};

      // Only add segments when value is not "All" / empty
      if (f.familySize && f.familySize !== "All") {
        parts.push(`family-size-${slug(f.familySize)}`);
      }
      if (f.hasAdditionalInformation && f.hasAdditionalInformation !== "All") {
        parts.push(`additional-info-${slug(f.hasAdditionalInformation)}`);
      }
      if (f.allocationStatus && f.allocationStatus !== "All") {
        parts.push(`allocation-${slug(f.allocationStatus)}`);
      }
      if (f.dropoffStatus && f.dropoffStatus !== "All") {
        parts.push(`dropoff-${slug(f.dropoffStatus)}`);
      }
      if (f.nominatorId && f.nominatorId !== "All") {
        parts.push(`nominator-${slug(f.nominatorId)}`);
      }
      if (f.bounced && f.bounced !== "All") {
        parts.push(`bounced-${slug(f.bounced)}`);
      }

      return `${parts.join("-")}.csv`;
    },
    updateSearch(results) {
      this.searchResults = results;
    },
    filtersChanged() {
      this.$store.dispatch("setGenericData", {
        key: `familiesFilters${this.listKey}`,
        data: this.filters,
      });
    },
    openModal(name) {
      this.modals[name] = true;
    },
    closeModal(name) {
      this.modals[name] = false;
    },
    downloadCSV() {
      const downloadData = this.searchResults.length
        ? this.searchResults
        : this.listingsData;

      const header = [
        "Family Reference",
        "Nominated By",
        "Dynamic",
        "Total Family Unit",
      ];

      if (this.options.showDonor) {
        header.push("Allocated Donor");
        header.push("Donor Email");
        header.push("Allocation Confirmed");
      }

      let rows;
      if (this.organisation.reference) {
        const orgTeamLeads = this.platformData.nominators.filter(
          (n) =>
            n.GSI3PK === this.organisation.requestId && n.type === "team-lead"
        );
        const tlHeader = [
          "Team Lead First Name",
          "Team Lead Last Name",
          "Team Lead Telephone",
          "Team Lead Email",
        ];
        rows = [tlHeader];

        for (const tl of orgTeamLeads) {
          rows.push([
            `"${tl.nominatorDetails.firstName}"`,
            `"${tl.nominatorDetails.lastName}"`,
            `"${tl.nominatorDetails.telephone}"`,
            `"${tl.nominatorDetails.email}"`,
          ]);
        }

        rows.push([`""`, `""`, `""`, `""`]);
        rows.push([header]);
      } else {
        rows = [header];
      }

      const data = downloadData.map((f) => {
        let tmp = document.createElement("DIV");
        tmp.innerHTML = f.familyDetail;
        const familyDetail = (tmp.textContent || tmp.innerText || "")
          .replace(/\n+/g, ",")
          .replace(/\s\s+/g, "")
          .replace(/,,+/g, ",")
          .replace(/^[,]+/g, "")
          .replace(/[,]+$/g, "")
          .replace(/,+/g, ", ");

        let nominatorName = f.nominatorDetail
          .match(/<strong>(.*?)<\/strong>/g)
          .map(function (val) {
            return val.replace(/<\/?r>/g, "");
          });
        tmp = document.createElement("DIV");
        tmp.innerHTML = nominatorName[0];
        nominatorName = tmp.textContent || tmp.innerText || "";

        let donorDetail = "";
        let donorEmail = "";
        if (this.options.showDonor) {
          donorDetail = "Not Allocated";
          if (f.allocatedTo) {
            const familyDonor = this?.platformData?.donors
              ? this.platformData.donors.find((n) => n.GSI2PK === f.allocatedTo)
              : {};

            if (familyDonor?.GSI2PK) {
              donorDetail = `${familyDonor.donorDetails.firstName} ${familyDonor.donorDetails.lastName}`;
              donorEmail = `${familyDonor.GSI3PK ? familyDonor.GSI3PK : ""}`;
            }
          }
        }
        let allocationStatus = "Unallocated";

        switch (f.status) {
          case "allocated-sent":
          case "allocated-unconfirmed":
            allocationStatus = "Allocated - Unconfirmed";
            break;
          case "allocated-confirmed":
            allocationStatus = "Allocated - Confirmed";
            break;
          case "allocated-unconfirmed":
            allocationStatus = "Allocated - Unconfirmed";
            break;
          case "unallocated":
          default:
            allocationStatus = "Unallocated";
            break;
        }

        const returnRow = [
          `"${f.reference}"`,
          `"${nominatorName}"`,
          `"${familyDetail}"`,
          `"${f.totalUnit}"`,
        ];

        if (this.options.showDonor) {
          returnRow.push(`"${donorDetail}"`);
          returnRow.push(`"${donorEmail}"`);
          returnRow.push(`"${allocationStatus}"`);
        }

        return returnRow;
      });
      rows.push(...data);

      let csvContent =
        "data:text/csv;charset=utf-8," +
        rows.map((e) => e.join(",")).join("\n");

      var encodedUri = encodeURI(csvContent);
      // window.open(encodedUri);
      /* */
      var link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", this.buildCsvFilename());
      document.body.appendChild(link); // Required for FF

      link.click();
      link.remove();
      /* */
    },
    blockAllocatedChange(row) {
      if (!this.userInGroup("admin") && row.allocatedTo && row.allocatedTo !== "unallocated") {
        Swal.fire({
          title: "Hamper locked",
          text: "This hamper has been allocated to a donor and cannot be changed. Please contact an administrator.",
          icon: "info",
        });
        return true;
      }
      return false;
    },
    async handleEdit(i, r) {
      if (this.blockAllocatedChange(r)) return;
      this.currentNominator = this.platformData.nominators.find(
        (n) => n.GSI2PK === r.nominatorId
      );
      this.editFamilyData = r;
      this.openModal("update");
      // this.$router.push(`/donors/view/${r.requestId}`);
    },
    async handleDelete(i, r) {
      if (this.blockAllocatedChange(r)) return;
      const updateRes = await deleteFamily(r.requestId);
      if (updateRes?.status != 200 && updateRes?.data?.messages) {
        this.messages = Object.keys(updateRes?.data?.messages).map((k) => ({
          error: updateRes?.data?.messages[k],
        }));
      } else {
        let indexToDelete = this.tableData.findIndex(
          (tableRow) => tableRow.requestId === r.requestId
        );
        if (indexToDelete >= 0) {
          this.tableData.splice(indexToDelete, 1);
        }
      }
      /* */
    },
    async handleBulkAction(i, k) {
      switch (k) {
        case "markDirect":
          this.doBulkMarkDirect(i);
          break;
      }
    },
    async handleCustomAction(i, k, r) {
      switch (k) {
        case "directHamper":
          await this.doMarkDirect(r);
          break;
        case "viewOrganisation":
          this.$router.push(`/organisations/view/${r.organisationId}`);
          break;
        case "splitFamily":
          this.currentNominator = this.platformData.nominators.find(
            (n) => n.GSI2PK === r.nominatorId
          );
          if (this.currentNominator) {
            this.familyData = this.tableData.find(
              (f) => f?.requestId === r?.requestId
            );

            if (
              this.familyData.allocatedTo &&
              this.familyData.allocatedTo != "unallocated"
            ) {
              Swal.fire({
                title: "Error",
                text: "This family has already been allocated and cannot be split",
                timer: 3000,
                showConfirmButton: false,
              });
            } else if (
              !this.familyData.members ||
              this.familyData.members.length <= 1
            ) {
              Swal.fire({
                title: "Error",
                text: "There must be at least 2 members in the family to split",
                timer: 3000,
                showConfirmButton: false,
              });
            } else {
              this.openModal("split");
            }
          }
          break;
        case "resetReferences":
          /* */
          this.isLoading = true;
          if (r.nominatorId) {
            const res = await fixReferences({
              nominatorId: r.nominatorId,
              campaign: this.$store.getters.getActiveCampaign,
            });
            if (res?.data?.messages) {
              this.messages = Object.keys(res?.data?.messages).map((k) => ({
                error: res?.data?.messages[k],
              }));
            }
            if (res.status == 200) {
              Swal.fire({
                title: "Success",
                text: "Reference fix request recieved. Please wait 5 minutes and refresh the data to confirm.",
                timer: 3000,
                showConfirmButton: false,
              });
            }
          } else {
            this.messages.push({
              error: "An unexpected error has occurred.",
            });
          }
          this.isLoading = false;
          /* */
          break;
        default:
          this.currentNominator = this.allNominators.find(
            (n) => n.requestId === r.nominatorId
          );
          this.$emit(k, i, r);
          break;
      }
    },
    handleEventBusEvent(requestId) {
      const nominator = this.tableData.find((n) => n?.requestId === requestId);

      if (nominator?.requestId) {
        // this.approveNom(nominator);
      }
    },
    async doSplitFamilies() {
      Swal.fire({
        title: "Success",
        text: "This family was split successfully.",
        timer: 3000,
        showConfirmButton: false,
      });

      await this.$store.commit("setForceRefresh", true);

      this.closeModal("split");
    },
    async saveFamilies(families) {
      const familyData = families.map((f) => ({
        allocatedTo: f?.allocatedTo ?? "",
        requestId: f?.GSI2PK ?? "",
        organisationId: f?.GSI3PK,
        nominatorId: f?.GSI3SK,
        reference: f?.SK ? f.GSI2SK.replace("SK#", "") : "",
        nominatorDetail: f?.nominatorDetail ?? "",
        familyDetail: f?.familyDetail ?? "",
        totalUnit: f?.totalUnit ?? 0,
        bagsReceived: f?.bagsReceived ?? 0,
        status: f?.status ?? "",
        members: f?.members ?? [],
        receiveStatus: f?.receiveStatus ?? "",
        dateAddedSort: moment(f?.dateAdded).format("YYYYMMDDHHmmss"),
      }));
      this.tableData = [...familyData];

      //Update platform data...
      /* */
      const nominatorSpecific = !(
        this.userInGroup("admin") || this.userInGroup("teamlead")
      );

      this.createKey = !this.createKey;

      Swal.fire({
        title: "Success",
        text: "Your family was saved successfully.",
        timer: 3000,
        showConfirmButton: false,
      });

      this.orgFamiliesTotal++;
      if (!this.maxFamilysCheck) {
        this.closeModal("create");
      }
    },
    splitFamilies(families) {
      this.tableData = [...this.tableData, ...families];
      this.createKey = !this.createKey;

      Swal.fire({
        title: "Success",
        text: "Your family was saved successfully.",
        timer: 3000,
        showConfirmButton: false,
      });

      this.orgFamiliesTotal++;
      if (!this.maxFamilysCheck) {
        this.closeModal("create");
      }
    },
    getErrorMessage(m) {
      for (const [key, value] of Object.entries(m)) {
        return `${value}`;
      }
    },
    async getFamilyData() {
      let familiesData = [];
      if (this.data && typeof this.data === "object") {
        familiesData = this.data;
      } else {
        const familiesResult = await listFamilies(
          this.$store.getters.getActiveCampaign,
          { organisationId: this.organisationId }
        );

        familiesData = familiesResult?.data ?? [];
      }
      const donorEmails = new Map(
        (this.platformData?.donors ?? []).map((donor) => [
          donor.GSI2PK,
          donor.GSI3PK ?? "",
        ])
      );
      this.tableData = familiesData.map((f) => ({
        allocatedTo: f?.allocatedTo ?? "",
        requestId: f?.GSI2PK ?? "",
        allocatedTo: f?.allocatedTo ?? "",
        organisationId: f?.GSI3PK,
        nominatorId: f?.GSI3SK,
        reference: f?.SK ? f.GSI2SK.replace("SK#", "") : "",
        nominatorDetail: f?.nominatorDetail ?? "",
        donorDetail: f?.donorDetail ?? "",
        donorEmail: donorEmails.get(f?.allocatedTo) ?? "",
        familyDetail: createFamilyDetail(f?.members),
        totalUnit: f?.totalUnit ?? 0,
        bagsReceived: f?.bagsReceived ?? 0,
        status: f?.status ?? "",
        members: f?.members ?? [],
        receiveStatus: f?.receiveStatus ?? "",
        dateAddedSort: moment(f?.dateAdded).format("YYYYMMDDHHmmss"),
      }));
    },
    async doMarkDirect(family) {
      if (!this.userInGroup("admin") || !this.options.directHamper || this.markingDirect) return;
      if (family.receiveStatus === "direct-hamper") return;
      this.markingDirect = true;
      try {
        const result = await markDirectHamper({
          hamperId: family.reference,
          campaignId: this.$store.getters.getActiveCampaign,
        });
        if (result?.status !== 200 || !result?.data?.success) {
          const messages = result?.data?.messages;
          throw new Error(messages ? Object.values(messages).join(" ") : "Could not mark the hamper as received direct.");
        }
        family.receiveStatus = "direct-hamper";
        Swal.fire({
          toast: true,
          position: "top-end",
          title: "Hamper marked as received direct",
          timer: 2000,
          timerProgressBar: true,
          showConfirmButton: false,
          icon: "success",
        });
      } catch (error) {
        Swal.fire({
          toast: true,
          position: "top-end",
          title: "Could not mark hamper as received direct",
          text: error.message,
          icon: "error",
          timer: 6000,
          timerProgressBar: true,
          showConfirmButton: false,
          showCloseButton: true,
        });
      } finally {
        this.markingDirect = false;
      }
    },
    async doBulkMarkDirect(families) {
      const hamperIds = families.map((f) => f.reference);
      const res = await markDirectHampersBulk({
        hamperIds: hamperIds,
        campaignId: this.$store.getters.getActiveCampaign,
      });
      if (res.data.success) {
        this.submitting = false;

        Swal.fire({
          title: `Hamper${
            hamperIds.length > 1 ? "s" : ""
          } successfully received`,
          timer: 2000,
          showConfirmButton: false,
        });

        await this.$store.commit("setForceRefresh", true);

        return true;
      } else {
        if (res?.data?.messages) {
          this.messages = Object.keys(res?.data?.messages).map((k) => ({
            error: res?.data?.messages[k],
          }));
        }
        return false;
      }
    },
  },
  async mounted() {
    this.allNominatorsData = this.allNominators;
    this.currentNominator = this.nominator;

    await this.getFamilyData();

    this.$emit("resultData", "families", this.tableData);
    this.isLoading = false;

    var valueArr = this.tableData.map(function (item) {
      return item.reference;
    });
    valueArr.some((item, idx) => {
      if (valueArr.indexOf(item) != idx) {
        this.duplicateReferences.push(valueArr[valueArr.indexOf(item)]);
      }
      return false;
    });
    if (this.isJamie()) {
      if (this.duplicateReferences.length) {
        this.fallBackSubHeading = `Duplicate references: ${this.duplicateReferences.join()}`;
      } else {
        this.fallBackSubHeading = "All families";
      }
    }

    EventBus.$on("$EventBusEvent", this.handleEventBusEvent);
  },
};
</script>
<style lang="scss">
.donors-list {
  .donorName,
  .donorEmail,
  .donorTelephone,
  .donorCompany,
  .donorAdditional {
    display: block;
  }

  .donorAdditional {
    padding-top: 10px;
  }
}
</style>
