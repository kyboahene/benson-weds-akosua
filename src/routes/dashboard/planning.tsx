import { DateField, TimeField } from '../../components/date-time-fields'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { EmptyState, Pagination, Skeleton, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { Delete, Edit, Plus } from '../../components/icons'
import { Button, Input, Modal, Select, Textarea } from '../../components/ui'
import { errorMessage, useAuth } from '../../lib/app'

export const Route = createFileRoute('/dashboard/planning')({ component: PlanningPage })

const TASK_STATUS = [
  ['TODO', 'To do'], ['IN_PROGRESS', 'In progress'], ['DONE', 'Done'],
] as const
const TASK_PRIORITY = [
  ['LOW', 'Low'], ['NORMAL', 'Normal'], ['HIGH', 'High'],
] as const

type TaskStatus = typeof TASK_STATUS[number][0]
type TaskPriority = typeof TASK_PRIORITY[number][0]
type TaskForm = { title: string; details: string; status: TaskStatus; priority: TaskPriority; dueDate: string; assignedToUserId: string; vendorId: string; eventMomentId: string }
type MomentForm = { title: string; startTime: string; endTime: string; location: string; details: string; vendorId: string; assignedToUserId: string }

const EMPTY_TASK: TaskForm = { title: '', details: '', status: 'TODO', priority: 'NORMAL', dueDate: '', assignedToUserId: '', vendorId: '', eventMomentId: '' }
const EMPTY_MOMENT: MomentForm = { title: '', startTime: '', endTime: '', location: '', details: '', vendorId: '', assignedToUserId: '' }

const formatHHMM = (date: Date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

function PlanningPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const tasks = useQuery(api.planner.listTasks, token ? { token } : 'skip')
  const moments = useQuery(api.planner.listRunOfShow, token ? { token } : 'skip')
  const vendors = useQuery(api.vendors.listVendors, token ? { token } : 'skip')
  const team = useQuery(api.planner.listActiveTeam, token ? { token } : 'skip')
  const createTask = useMutation(api.planner.createTask)
  const updateTask = useMutation(api.planner.updateTask)
  const deleteTask = useMutation(api.planner.deleteTask)
  const createMoment = useMutation(api.planner.createRunOfShowMoment)
  const updateMoment = useMutation(api.planner.updateRunOfShowMoment)
  const deleteMoment = useMutation(api.planner.deleteRunOfShowMoment)

  const [taskForm, setTaskForm] = useState<TaskForm>(EMPTY_TASK)
  const [momentForm, setMomentForm] = useState<MomentForm>(EMPTY_MOMENT)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editingMomentId, setEditingMomentId] = useState<string | null>(null)
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [momentModalOpen, setMomentModalOpen] = useState(false)
  const [taskError, setTaskError] = useState<string | null>(null)
  const [momentError, setMomentError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [view, setView] = useState<'tasks' | 'schedule'>('tasks')
  const [daySheetOpen, setDaySheetOpen] = useState(false)
  const [nowTime, setNowTime] = useState(() => formatHHMM(new Date()))

  useEffect(() => {
    const timer = setInterval(() => setNowTime(formatHHMM(new Date())), 60_000)
    return () => clearInterval(timer)
  }, [])

  const currentMoment = useMemo(
    () => (moments ?? []).filter((moment, index, schedule) => {
      const end = moment.endTime || schedule[index + 1]?.startTime
      return moment.startTime <= nowTime && (end ? nowTime < end : moment.startTime === nowTime)
    }).at(-1),
    [moments, nowTime],
  )
  const nextMoment = useMemo(
    () => (moments ?? []).find((m) => m.startTime > nowTime),
    [moments, nowTime],
  )
  const momentBadge = (momentId: string) =>
    currentMoment?._id === momentId ? 'Now' : nextMoment?._id === momentId ? 'Next' : ''

  const filteredTasks = useMemo(
    () => (tasks ?? []).filter((task) => statusFilter === 'ALL' || task.status === statusFilter),
    [tasks, statusFilter],
  )
  const taskPagination = usePageSlice(filteredTasks, 10, statusFilter)
  const momentPagination = usePageSlice(moments ?? [])

  function openNewTask() {
    setEditingTaskId(null)
    setTaskForm(EMPTY_TASK)
    setTaskError(null)
    setTaskModalOpen(true)
  }

  function openTaskEdit(id: string) {
    const task = tasks?.find((item) => item._id === id)
    if (!task) return
    setEditingTaskId(id)
    setTaskForm({
      title: task.title, details: task.details ?? '', status: task.status, priority: task.priority,
      dueDate: task.dueDate ?? '', assignedToUserId: task.assignedToUserId ?? '',
      vendorId: task.vendorId ?? '', eventMomentId: task.eventMomentId ?? '',
    })
    setTaskError(null)
    setTaskModalOpen(true)
  }

  function openNewMoment() {
    setEditingMomentId(null)
    setMomentForm(EMPTY_MOMENT)
    setMomentError(null)
    setMomentModalOpen(true)
  }

  function openMomentEdit(id: string) {
    const moment = moments?.find((item) => item._id === id)
    if (!moment) return
    setEditingMomentId(id)
    setMomentForm({
      title: moment.title, startTime: moment.startTime, endTime: moment.endTime ?? '',
      location: moment.location ?? '', details: moment.details ?? '',
      vendorId: moment.vendorId ?? '', assignedToUserId: moment.assignedToUserId ?? '',
    })
    setMomentError(null)
    setMomentModalOpen(true)
  }

  async function onSaveTask(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setBusy(true)
    setTaskError(null)
    try {
      const payload = {
        token, title: taskForm.title, details: taskForm.details || undefined,
        status: taskForm.status, priority: taskForm.priority, dueDate: taskForm.dueDate || undefined,
        assignedToUserId: taskForm.assignedToUserId ? taskForm.assignedToUserId as never : undefined,
        vendorId: taskForm.vendorId ? taskForm.vendorId as never : undefined,
        eventMomentId: taskForm.eventMomentId ? taskForm.eventMomentId as never : undefined,
      }
      if (editingTaskId) await updateTask({ ...payload, taskId: editingTaskId as never })
      else await createTask(payload)
      setTaskModalOpen(false)
    } catch (cause) {
      setTaskError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function onSaveMoment(event: FormEvent) {
    event.preventDefault()
    if (!token) return
    setBusy(true)
    setMomentError(null)
    try {
      const payload = {
        token, title: momentForm.title, startTime: momentForm.startTime,
        endTime: momentForm.endTime || undefined, location: momentForm.location || undefined,
        details: momentForm.details || undefined,
        vendorId: momentForm.vendorId ? momentForm.vendorId as never : undefined,
        assignedToUserId: momentForm.assignedToUserId ? momentForm.assignedToUserId as never : undefined,
      }
      if (editingMomentId) await updateMoment({ ...payload, momentId: editingMomentId as never })
      else await createMoment(payload)
      setMomentModalOpen(false)
    } catch (cause) {
      setMomentError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function onDeleteTask(id: string, title: string) {
    if (!token || !window.confirm(`Delete task “${title}”?`)) return
    setPageError(null)
    try { await deleteTask({ token, taskId: id as never }) }
    catch (cause) { setPageError(errorMessage(cause)) }
  }

  async function onDeleteMoment(id: string, title: string) {
    if (!token || !window.confirm(`Remove “${title}” from the wedding-day schedule?`)) return
    setPageError(null)
    try { await deleteMoment({ token, momentId: id as never }) }
    catch (cause) { setPageError(errorMessage(cause)) }
  }

  const taskField = <K extends keyof TaskForm>(key: K, value: TaskForm[K]) => setTaskForm((current) => ({ ...current, [key]: value }))
  const momentField = <K extends keyof MomentForm>(key: K, value: MomentForm[K]) => setMomentForm((current) => ({ ...current, [key]: value }))
  const teamOptions = [{ value: '', label: 'Unassigned' }, ...(team ?? []).map((member) => ({ value: member._id, label: member.name }))]
  const vendorOptions = [{ value: '', label: 'No vendor linked' }, ...(vendors ?? []).map((vendor) => ({ value: vendor._id, label: vendor.name }))]
  const momentOptions = [{ value: '', label: 'No schedule item linked' }, ...(moments ?? []).map((moment) => ({ value: moment._id, label: `${moment.startTime} · ${moment.title}` }))]

  return (
    <section aria-labelledby="planning-title">
      <header className="workspace-heading">
        <div>
          <h1 id="planning-title">Tasks &amp; schedule</h1>
          <p>Plan what needs doing before the wedding and what happens on the day.</p>
        </div>
        <Button type="button" onClick={view === 'tasks' ? openNewTask : openNewMoment}><Plus size={18} /> {view === 'tasks' ? 'Add task' : 'Add schedule item'}</Button>
      </header>
      <div className="workspace-switch" role="group" aria-label="Planning view">
        <button type="button" aria-pressed={view === 'tasks'} onClick={() => setView('tasks')}>Planning tasks</button>
        <button type="button" aria-pressed={view === 'schedule'} onClick={() => setView('schedule')}>Wedding-day schedule</button>
      </div>
      {pageError ? <div className="demo-alert demo-alert-danger mb-4" role="alert">{pageError}</div> : null}

      {view === 'schedule' && daySheetOpen ? (
        <section className="demo-panel mb-6" aria-label="Wedding-day sheet">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="demo-section-title m-0">Wedding-day sheet</h2>
              <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">Hand this to the MC or print it for the day. <strong>Now</strong> and <strong>Next</strong> follow your device clock (currently {nowTime}).</p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setDaySheetOpen(false)}>Hide sheet</Button>
              <Button type="button" onClick={() => window.print()}>Print sheet</Button>
            </div>
          </div>
          {!moments ? <Skeleton className="h-24 w-full rounded-xl" /> : moments.length === 0 ? (
            <p className="m-0 text-sm text-[var(--sea-ink-soft)]">Add your first schedule item to build the day sheet.</p>
          ) : (
            <ol className="print-sheet m-0 space-y-2 p-0">
              {moments.map((moment) => {
                const badge = momentBadge(moment._id)
                return (
                  <li key={moment._id} className={`list-none rounded-xl border p-3 ${badge ? 'border-[#a8861a] bg-[#fdf6e0]' : 'border-[var(--line)]'}`}>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="min-w-28 text-sm font-bold tabular-nums">{moment.startTime}{moment.endTime ? `–${moment.endTime}` : ''}</span>
                      <strong className="text-sm">{moment.title}</strong>
                      {badge ? <span className="demo-pill">{badge}</span> : null}
                      <span className="text-sm text-[var(--sea-ink-soft)]">{[moment.location, moment.vendorName, moment.assigneeName].filter(Boolean).join(' · ')}</span>
                    </div>
                    {moment.details ? <p className="mb-0 mt-1 text-sm">{moment.details}</p> : null}
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      ) : null}

      {view === 'tasks' ? (
        <section className="demo-panel min-w-0">
          <div className="mb-4 max-w-xs"><Select label="Filter tasks" value={statusFilter} onChange={setStatusFilter} options={[{ value: 'ALL', label: 'All tasks' }, ...TASK_STATUS.map(([value, label]) => ({ value, label }))]} /></div>
          {!tasks ? <TableSkeleton headers={['Task', 'Status', 'Due', 'Owner', '']} rows={6} /> : filteredTasks.length === 0 ? (
            <EmptyState>{tasks.length === 0 ? 'No tasks yet. Start with the next decision or booking to keep the plan moving.' : 'No tasks in this stage.'}</EmptyState>
          ) : (
            <ResponsiveTable label="Planning tasks" headers={['Task', 'Status', 'Due', 'Owner', '']}>{taskPagination.items.map((task) => (
                <tr role="row" key={task._id}>
                  <TableCell><strong>{task.title}</strong><div className="text-sm text-[var(--sea-ink-soft)]">{task.details || [task.vendorName, task.eventMomentTitle].filter(Boolean).join(' · ') || 'No extra details'}</div><span className="demo-pill mt-1">{task.priority === 'HIGH' ? 'High priority' : task.priority === 'LOW' ? 'Low priority' : 'Normal priority'}</span></TableCell>
                  <TableCell label="Status">{TASK_STATUS.find(([value]) => value === task.status)?.[1]}</TableCell>
                  <TableCell label="Due" className="whitespace-nowrap">{task.dueDate || '—'}</TableCell>
                  <TableCell label="Owner">{task.assigneeName || 'Unassigned'}</TableCell>
                  <TableCell className="whitespace-nowrap"><button type="button" aria-label={`Edit ${task.title}`} title="Edit" className="icon-action" onClick={() => openTaskEdit(task._id)}><Edit size={20} /></button>{isAdmin ? <button type="button" aria-label={`Delete ${task.title}`} title="Delete" className="icon-action icon-action-danger" onClick={() => void onDeleteTask(task._id, task.title)}><Delete size={20} /></button> : null}</TableCell>
                </tr>
              ))}</ResponsiveTable>
          )}
          {tasks && filteredTasks.length > 0 ? <Pagination page={taskPagination.page} pageCount={taskPagination.pageCount} total={taskPagination.total} pageSize={taskPagination.pageSize} onPageChange={taskPagination.setPage} /> : null}
        </section>

      ) : !daySheetOpen ? (
        <section className="demo-panel min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="demo-section-title m-0">Running order</h2><p className="mt-1 text-sm text-[var(--sea-ink-soft)]">Times, locations, and who is responsible.</p></div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setDaySheetOpen((open) => !open)} disabled={!moments || moments.length === 0}>Open day sheet</Button>
            </div>
          </div>
          {!moments ? (
            <div className="space-y-3" aria-busy="true">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex gap-4 rounded-xl border border-[var(--line)] p-4"><Skeleton className="h-5 w-14 shrink-0" /><div className="flex-1"><Skeleton className="h-5 w-1/2" /><Skeleton className="mt-3 h-4 w-2/3" /></div></div>)}</div>
          ) : moments.length === 0 ? <EmptyState>Add ceremony, reception, and vendor arrival times to build the day’s shared schedule.</EmptyState> : (
            <ol className="m-0 space-y-3 p-0">
              {momentPagination.items.map((moment) => (
                <li key={moment._id} className="relative list-none rounded-xl border border-[var(--line)] bg-white/70 p-4">
                  <div className="schedule-row">
                    <div className="min-w-14 pt-0.5 text-sm font-bold tabular-nums text-[#8a6a0f]">{moment.startTime}{moment.endTime ? <span className="block text-xs font-normal text-[var(--sea-ink-soft)]">to {moment.endTime}</span> : null}</div>
                    <div className="min-w-0 flex-1"><h3 className="m-0 text-base font-bold">{moment.title}</h3><p className="mt-1 text-sm text-[var(--sea-ink-soft)]">{[moment.location, moment.vendorName, moment.assigneeName].filter(Boolean).join(' · ') || 'No location or owner yet'}</p>{moment.details ? <p className="mt-2 text-sm">{moment.details}</p> : null}</div>
                    <div className="schedule-actions"><button type="button" aria-label={`Edit ${moment.title}`} title="Edit" className="icon-action" onClick={() => openMomentEdit(moment._id)}><Edit size={20} /></button>{isAdmin ? <button type="button" aria-label={`Delete ${moment.title}`} title="Delete" className="icon-action icon-action-danger" onClick={() => void onDeleteMoment(moment._id, moment.title)}><Delete size={20} /></button> : null}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {moments && moments.length > 0 ? <Pagination page={momentPagination.page} pageCount={momentPagination.pageCount} total={momentPagination.total} pageSize={momentPagination.pageSize} onPageChange={momentPagination.setPage} /> : null}
        </section>
      ) : null}

      <Modal open={taskModalOpen} title={editingTaskId ? 'Edit planning task' : 'Add a planning task'} description="Keep the task connected to the vendor, owner, and schedule details that matter." onClose={() => setTaskModalOpen(false)}>
        <form onSubmit={(event) => void onSaveTask(event)} className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Task *</span><Input required value={taskForm.title} onChange={(event) => taskField('title', event.target.value)} placeholder="e.g. Confirm final guest count with caterer" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Details</span><Textarea value={taskForm.details} onChange={(event) => taskField('details', event.target.value)} placeholder="Add the decision, checklist, or handoff details…" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Status</span><Select label="Status" value={taskForm.status} onChange={(value) => taskField('status', value as TaskStatus)} options={TASK_STATUS.map(([value, label]) => ({ value, label }))} /></div>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Priority</span><Select label="Priority" value={taskForm.priority} onChange={(value) => taskField('priority', value as TaskPriority)} options={TASK_PRIORITY.map(([value, label]) => ({ value, label }))} /></div>
            <DateField label="Due date" value={taskForm.dueDate} onChange={(value) => taskField('dueDate', value)} />
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Owner</span><Select label="Owner" value={taskForm.assignedToUserId} onChange={(value) => taskField('assignedToUserId', value)} options={teamOptions} /></div>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Vendor</span><Select label="Vendor" value={taskForm.vendorId} onChange={(value) => taskField('vendorId', value)} options={vendorOptions} /></div>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Wedding-day schedule item</span><Select label="Wedding-day schedule item" value={taskForm.eventMomentId} onChange={(value) => taskField('eventMomentId', value)} options={momentOptions} /></div>
          </div>
          {taskError ? <div className="demo-alert demo-alert-danger">{taskError}</div> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setTaskModalOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingTaskId ? 'Save task' : 'Add task'}</Button></div>
        </form>
      </Modal>

      <Modal open={momentModalOpen} title={editingMomentId ? 'Edit schedule item' : 'Add a schedule item'} description="Times are local to the wedding venue. Add the people, supplier, and setup notes needed to run it well." onClose={() => setMomentModalOpen(false)}>
        <form onSubmit={(event) => void onSaveMoment(event)} className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-bold">Schedule item *</span><Input required value={momentForm.title} onChange={(event) => momentField('title', event.target.value)} placeholder="e.g. Ceremony begins" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <TimeField label="Start time" required value={momentForm.startTime} onChange={(value) => momentField('startTime', value)} />
            <TimeField label="End time" value={momentForm.endTime} onChange={(value) => momentField('endTime', value)} />
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Location</span><Input value={momentForm.location} onChange={(event) => momentField('location', event.target.value)} placeholder="Church, garden, reception hall…" /></label>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">Vendor</span><Select label="Vendor" value={momentForm.vendorId} onChange={(value) => momentField('vendorId', value)} options={vendorOptions} /></div>
            <div className="block"><span className="mb-1.5 block text-sm font-bold">On-site owner</span><Select label="On-site owner" value={momentForm.assignedToUserId} onChange={(value) => momentField('assignedToUserId', value)} options={teamOptions} /></div>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-bold">Setup or handoff notes</span><Textarea value={momentForm.details} onChange={(event) => momentField('details', event.target.value)} placeholder="Arrival, setup, cues, handoff…" /></label>
          </div>
          {momentError ? <div className="demo-alert demo-alert-danger">{momentError}</div> : null}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setMomentModalOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingMomentId ? 'Save schedule item' : 'Add schedule item'}</Button></div>
        </form>
      </Modal>
    </section>
  )
}
