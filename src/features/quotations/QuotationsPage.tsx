import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchOfferSelectionMode, fetchQuotations, updateOfferSelectionMode } from '@/core/api/services.ts'
import type { OfferSelectionSetting, Quotation } from '@/core/api/types.ts'
import { useAuth } from '@/core/auth/AuthContext.tsx'
import { PERMISSIONS } from '@/core/constants/permissions.ts'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog.tsx'
import { PageHeader } from '@/shared/components/PageHeader.tsx'
import { DateRangeFilter, FilterBar, StatusFilter } from '@/shared/components/FilterBar.tsx'
import { SearchInput } from '@/shared/components/SearchInput.tsx'
import { DataTable, type Column } from '@/shared/components/DataTable.tsx'
import { TableIconButton } from '@/shared/components/TableIconButton.tsx'
import { StatusBadge } from '@/shared/components/StatusBadge.tsx'
import { useListQuery } from '@/shared/hooks/useListQuery.ts'
import { useCatalog } from '@/shared/hooks/useCatalog.ts'
import { displayValue, formatMoney, organizationName } from '@/shared/utils/format.ts'
import { DownloadReportButton } from '@/shared/reports/DownloadReportButton.tsx'
import { createListReport, listReportFilters, reportStatus } from '@/shared/reports/buildReport.ts'
import { fetchAllPages } from '@/shared/reports/fetchAllPages.ts'

type SelectionMode = OfferSelectionSetting['offer_selection_mode']

const selectionModeQueryKey = ['settings', 'offer-selection'] as const
const selectionModeLabels = {
  admin: { title: 'settings.offerSelectionAdmin', hint: 'settings.offerSelectionAdminHint' },
  customer: { title: 'settings.offerSelectionCustomer', hint: 'settings.offerSelectionCustomerHint' },
} as const

function OfferSelectionControl() {
  const { t } = useTranslation()
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const [pendingMode, setPendingMode] = useState<SelectionMode | null>(null)
  const query = useQuery({ queryKey: selectionModeQueryKey, queryFn: fetchOfferSelectionMode })
  const save = useMutation({
    mutationFn: updateOfferSelectionMode,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: selectionModeQueryKey })
    },
    onSuccess: (setting) => {
      queryClient.setQueryData(selectionModeQueryKey, setting)
      setPendingMode(null)
    },
  })
  const activeMode = query.data?.offer_selection_mode
  const canManage = hasPermission(PERMISSIONS.QUOTATIONS_MANAGE)

  return (
    <section className="mz-card" aria-labelledby="offer-selection-title">
      <div className="mz-card__body">
        <h2 id="offer-selection-title">{t('settings.offerSelection')}</h2>
        {query.isPending && <p role="status">{t('common.loading')}</p>}
        {query.isError && (
          <>
            <p role="alert">{t('settings.offerSelectionLoadFailed')}</p>
            <button type="button" className="mz-btn mz-btn--ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>
              {t('common.retry')}
            </button>
          </>
        )}
        {activeMode && canManage && !query.isError ? (
          <select
            className="mz-input"
            aria-labelledby="offer-selection-title"
            value={activeMode}
            disabled={save.isPending || pendingMode !== null}
            onChange={(event) => {
              save.reset()
              setPendingMode(event.target.value === 'admin' ? 'admin' : 'customer')
            }}
          >
            <option value="admin">{t(selectionModeLabels.admin.title)}</option>
            <option value="customer">{t(selectionModeLabels.customer.title)}</option>
          </select>
        ) : activeMode && <strong>{t(selectionModeLabels[activeMode].title)}</strong>}
        {activeMode && <p>{t(selectionModeLabels[activeMode].hint)}</p>}
        {save.isSuccess && <p role="status">{t('settings.offerSelectionSaved')}</p>}
      </div>
      <ConfirmDialog
        open={pendingMode !== null}
        title={t('settings.offerSelectionSave')}
        confirmLabel={t(save.isPending ? 'common.saving' : 'common.save')}
        busy={save.isPending}
        onConfirm={() => {
          if (pendingMode) save.mutate(pendingMode)
        }}
        onClose={() => {
          setPendingMode(null)
          save.reset()
        }}
      >
        {pendingMode && <p>{t(selectionModeLabels[pendingMode].title)}</p>}
        <p>{t('settings.offerSelectionHint')}</p>
        {save.isError && <p role="alert">{t('settings.offerSelectionFailed')}</p>}
      </ConfirmDialog>
    </section>
  )
}

export function QuotationsPage() {
  const { t } = useTranslation()
  const list = useListQuery()
  const catalog = useCatalog()
  const statuses = catalog.data?.quotation_statuses ?? ['submitted', 'withdrawn', 'accepted', 'rejected', 'expired']
  const query = useQuery({
    queryKey: ['quotations', list.search, list.status, list.dateFrom, list.dateTo, list.page],
    queryFn: () =>
      fetchQuotations({
        search: list.search,
        status: list.status,
        date_from: list.dateFrom,
        date_to: list.dateTo,
        page: list.page,
      }),
  })

  const columns: Column<Quotation>[] = [
    {
      id: 'ref',
      header: t('common.reference'),
      cell: (row) => (
        <Link className="mz-link" to={`/quotations/${row.id}`}>
          {row.reference}
        </Link>
      ),
    },
    { id: 'provider', header: t('common.provider'), cell: (row) => organizationName(row.provider) },
    { id: 'price', header: t('quotations.price'), cell: (row) => formatMoney(row.total_price, row.currency ?? undefined) },
    { id: 'trucks', header: t('quotations.truckCount'), cell: (row) => displayValue(row.truck_count) },
    { id: 'trips', header: t('quotations.tripCount'), cell: (row) => displayValue(row.trip_count) },
    { id: 'status', header: t('common.status'), cell: (row) => <StatusBadge status={row.status} /> },
    {
      id: 'actions',
      header: t('common.actions'),
      cell: (row) => <TableIconButton icon="view" label={t('common.view')} to={`/quotations/${row.id}`} />,
    },
  ]

  return (
    <>
      <PageHeader
        title={t('quotations.title')}
        subtitle={t('quotations.subtitle')}
        actions={
          <DownloadReportButton
            build={async () => {
              const items = await fetchAllPages((page, perPage) =>
                fetchQuotations({
                  search: list.search,
                  status: list.status,
                  date_from: list.dateFrom,
                  date_to: list.dateTo,
                  page,
                  per_page: perPage,
                }),
              )
              return createListReport({
                title: t('quotations.title'),
                subtitle: t('quotations.subtitle'),
                filters: listReportFilters(t, list),
                columns: [
                  t('common.reference'),
                  t('common.provider'),
                  t('quotations.price'),
                  t('quotations.truckCount'),
                  t('quotations.tripCount'),
                  t('common.status'),
                ],
                rows: items.map((row) => [
                  row.reference,
                  organizationName(row.provider),
                  formatMoney(row.total_price, row.currency ?? undefined),
                  displayValue(row.truck_count),
                  displayValue(row.trip_count),
                  reportStatus(t, row.status),
                ]),
              })
            }}
          />
        }
      />
      <OfferSelectionControl />
      <FilterBar>
        <SearchInput
          value={list.search}
          onChange={(value) => list.setFilter('search', value)}
          placeholder={t('common.searchReference')}
        />
        <StatusFilter
          value={list.status}
          options={statuses}
          onChange={(value) => list.setFilter('status', value)}
          allLabel={t('common.allStatuses')}
          label={(status) => t(`status.${status}`)}
        />
        <DateRangeFilter
          from={list.dateFrom}
          to={list.dateTo}
          onChange={(nextFrom, nextTo) => list.setFilters({ date_from: nextFrom, date_to: nextTo })}
        />
      </FilterBar>
      <DataTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        meta={query.data?.meta}
        onPageChange={list.setPage}
        rowTo={(row) => `/quotations/${row.id}`}
      />
    </>
  )
}
