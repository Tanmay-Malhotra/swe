import { useState, useEffect, useOptimistic, useActionState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart,
  FileText,
  CheckCircle,
  Truck,
  ClipboardList,
  TrendingUp,
  Clock,
  Wrench,
  Boxes,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { getEnquiries, type Enquiry } from "@/lib/actions/enquiries";
import { getTasks, updateTaskStatus, type ProductionTask } from "@/lib/actions/tasks";
import {
  getMachineMaintenance,
  recordMachineMaintenance,
  type MachineMaintenance,
} from "@/lib/actions/machines";
import {
  getFinancialAnalytics,
  getProductionAnalytics,
  getRawMaterialForecast,
  type FinancialAnalytics,
  type ProductionAnalytics,
  type RawMaterialForecast,
} from "@/lib/actions/analytics";

// --- Skeleton Components ---

function MetricsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-7 w-16 mb-2" />
            <Skeleton className="h-3 w-28" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TableSkeleton({ cols, rows = 3 }: { cols: number; rows?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border/50">
      <Table>
        <TableHeader className="bg-muted/30">
          <TableRow>
            {Array.from({ length: cols }).map((_, i) => (
              <TableHead key={i}>
                <Skeleton className="h-4 w-20" />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, r) => (
            <TableRow key={r}>
              {Array.from({ length: cols }).map((_, c) => (
                <TableCell key={c}>
                  <Skeleton className="h-4 w-full max-w-[120px]" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// --- Types ---

interface AnalyticsState {
  financial: FinancialAnalytics | null;
  production: ProductionAnalytics | null;
}

const TABS = [
  { id: "analytics", label: "Analytics", icon: BarChart },
  { id: "enquiries", label: "Enquiries & Quotes", icon: FileText },
  { id: "production", label: "Production", icon: ClipboardList },
  { id: "materials", label: "Raw Material Forecast", icon: Boxes },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
  { id: "quality", label: "Quality Control", icon: CheckCircle },
  { id: "logistics", label: "Shipments", icon: Truck },
];

// --- Action functions for useActionState ---

async function fetchAnalytics(): Promise<AnalyticsState | null> {
  const [financial, production] = await Promise.allSettled([
    getFinancialAnalytics(),
    getProductionAnalytics(),
  ]);
  return {
    financial: financial.status === "fulfilled" ? financial.value : null,
    production: production.status === "fulfilled" ? production.value : null,
  };
}

async function fetchEnquiries(): Promise<Enquiry[]> {
  return getEnquiries();
}

async function fetchTasks(): Promise<ProductionTask[]> {
  return getTasks();
}

async function fetchMachineMaintenance(): Promise<MachineMaintenance[]> {
  return getMachineMaintenance();
}

async function fetchRawMaterialForecast(): Promise<RawMaterialForecast | null> {
  return getRawMaterialForecast(30, 90, 5);
}

function formatDateTime(value: string | null) {
  if (!value) return "Not recorded";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function getSeverityClasses(severity: MachineMaintenance["severity"]) {
  switch (severity) {
    case "critical":
      return "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300";
    case "warning":
      return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300";
    case "inactive":
      return "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300";
    default:
      return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300";
  }
}

function getSeverityLabel(severity: MachineMaintenance["severity"]) {
  switch (severity) {
    case "critical":
      return "Action required";
    case "warning":
      return "Plan service";
    case "inactive":
      return "Inactive";
    default:
      return "Healthy";
  }
}

export function ManagerDashboard() {
  const [activeTab, setActiveTab] = useState("analytics");
  const [maintenanceUpdatingId, setMaintenanceUpdatingId] = useState<number | null>(null);

  // useActionState for each data source
  const [analytics, loadAnalytics, analyticsLoading] = useActionState(fetchAnalytics, null);
  const [enquiries, loadEnquiries, enquiriesLoading] = useActionState(fetchEnquiries, []);
  const [tasks, loadTasks, tasksLoading] = useActionState(fetchTasks, []);
  const [maintenanceMachines, loadMaintenanceMachines, maintenanceLoading] = useActionState(
    fetchMachineMaintenance,
    []
  );
  const [rawMaterialForecast, loadRawMaterialForecast, rawMaterialForecastLoading] =
    useActionState(fetchRawMaterialForecast, null);

  // Optimistic task updates (e.g. marking a task status)
  const [optimisticTasks, setOptimisticTask] = useOptimistic(
    tasks,
    (currentTasks: ProductionTask[], updatedTask: ProductionTask) =>
      currentTasks.map((t) => (t.id === updatedTask.id ? updatedTask : t))
  );

  const handleUpdateTaskStatus = async (taskId: number | string, newStatus: string) => {
    const taskToUpdate = optimisticTasks.find((t) => t.id === taskId);
    if (taskToUpdate) {
      setOptimisticTask({ ...taskToUpdate, status: newStatus });
    }
    try {
      await updateTaskStatus(Number(taskId), newStatus);
      // Reload tasks to get server state
      loadTasks();
    } catch (err) {
      console.error("Failed to update task", err);
      loadTasks(); // rollback by refetching
    }
  };

  const handleRecordMaintenance = async (machineId: number) => {
    setMaintenanceUpdatingId(machineId);
    try {
      await recordMachineMaintenance(machineId);
      loadMaintenanceMachines();
    } catch (err) {
      console.error("Failed to record maintenance", err);
    } finally {
      setMaintenanceUpdatingId(null);
    }
  };

  // Fetch data when tab changes
  useEffect(() => {
    if (activeTab === "analytics") loadAnalytics();
    else if (activeTab === "enquiries") loadEnquiries();
    else if (activeTab === "production") loadTasks();
    else if (activeTab === "materials") loadRawMaterialForecast();
    else if (activeTab === "maintenance") loadMaintenanceMachines();
  }, [activeTab, loadAnalytics, loadEnquiries, loadTasks, loadRawMaterialForecast, loadMaintenanceMachines]);

  const isLoading =
    (activeTab === "analytics" && analyticsLoading) ||
    (activeTab === "enquiries" && enquiriesLoading) ||
    (activeTab === "production" && tasksLoading) ||
    (activeTab === "materials" && rawMaterialForecastLoading) ||
    (activeTab === "maintenance" && maintenanceLoading);

  const maxForecastSeries = Math.max(
    ...(rawMaterialForecast?.chart_data.series ?? [0]),
    1
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-6 font-sans md:p-10">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Manager Overview
          </h1>
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
              <Clock className="h-4 w-4" /> Updating...
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Manage end-to-end production and operations.
        </p>
      </div>

      {/* Top Level Metrics */}
      {analyticsLoading || !analytics ? (
        <MetricsSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Active Enquiries",
              value: analytics.production?.total_tasks ?? "—",
              icon: FileText,
              trend: "Total tracked tasks",
            },
            {
              title: "Ongoing Production",
              value: analytics.production
                ? `${analytics.production.in_progress_tasks} tasks`
                : "—",
              icon: ClipboardList,
              trend: `${analytics.production?.completed_tasks ?? 0} completed`,
            },
            {
              title: "Pending QC",
              value: analytics.production
                ? `${analytics.production.pending_qc} batches`
                : "—",
              icon: CheckCircle,
              trend: "Awaiting inspection",
            },
            {
              title: "Revenue (MTD)",
              value: analytics.financial?.total_revenue !== undefined
                ? `$${analytics.financial.total_revenue.toLocaleString()}`
                : "—",
              icon: TrendingUp,
              trend: analytics.financial?.total_profit !== undefined
                ? `Profit: $${analytics.financial.total_profit.toLocaleString()}`
                : "",
            },
          ].map((metric, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, ease: "easeOut", duration: 0.4 }}
            >
              <Card className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl transition-all hover:bg-background/80 hover:shadow-md">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {metric.title}
                  </CardTitle>
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                    <metric.icon className="h-4 w-4 text-primary" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-semibold">{metric.value}</div>
                  <p className="mt-1 text-xs font-medium text-muted-foreground/80">
                    {metric.trend}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="scrollbar-hide flex overflow-x-auto border-b border-border/50 pb-[1px]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative flex items-center gap-2 px-5 py-3 text-sm font-medium whitespace-nowrap transition-colors",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {isActive && (
                <motion.div
                  layoutId="manager-active-tab"
                  className="absolute bottom-0 left-0 h-0.5 w-full rounded-t-full bg-primary"
                  initial={false}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Area */}
      <div className="relative min-h-[400px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            {activeTab === "analytics" && (
              <Card className="overflow-hidden border-border/40 bg-background/60 shadow-sm backdrop-blur-xl">
                <CardHeader>
                  <CardTitle>Financial & Operational Analytics</CardTitle>
                  <CardDescription>
                    Overview of key performance indicators.
                  </CardDescription>
                </CardHeader>
                <CardContent className="border-t border-border/40 bg-muted/10 p-6">
                  {analyticsLoading ? (
                    <div className="space-y-4">
                      <Skeleton className="h-6 w-48" />
                      <div className="grid grid-cols-2 gap-4">
                        <Skeleton className="h-32 rounded-xl" />
                        <Skeleton className="h-32 rounded-xl" />
                      </div>
                    </div>
                  ) : analytics?.financial ? (
                    <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                      {[
                        { 
                          label: "Revenue", 
                          value: analytics.financial.total_revenue !== undefined 
                            ? `$${analytics.financial.total_revenue.toLocaleString()}` 
                            : "—" 
                        },
                        { 
                          label: "Cost", 
                          value: analytics.financial.total_cost !== undefined 
                            ? `$${analytics.financial.total_cost.toLocaleString()}` 
                            : "—" 
                        },
                        { 
                          label: "Profit", 
                          value: analytics.financial.total_profit !== undefined 
                            ? `$${analytics.financial.total_profit.toLocaleString()}` 
                            : "—" 
                        },
                        { 
                          label: "Invoices", 
                          value: analytics.financial.invoices_count ?? 0 
                        },
                      ].map((item, i) => (
                        <div key={i} className="rounded-xl border border-border/40 bg-background/80 p-4 text-center">
                          <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                          <p className="mt-1 text-xl font-semibold">{item.value}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground py-12 justify-center">
                      <BarChart className="h-4 w-4" /> No analytics data available.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === "enquiries" && (
              <Card className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl">
                <CardHeader>
                  <CardTitle>Recent Enquiries</CardTitle>
                  <CardDescription>
                    Manage customer requests and generate quotations.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {enquiriesLoading ? (
                    <TableSkeleton cols={6} />
                  ) : (
                    <div className="overflow-hidden rounded-lg border border-border/50">
                      <Table>
                        <TableHeader className="bg-muted/30">
                          <TableRow>
                            <TableHead className="font-medium">ID</TableHead>
                            <TableHead className="font-medium">Customer</TableHead>
                            <TableHead className="font-medium">Product Spec</TableHead>
                            <TableHead className="font-medium">Date</TableHead>
                            <TableHead className="font-medium">Status</TableHead>
                            <TableHead className="text-right font-medium">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {enquiries.map((enq) => (
                            <TableRow
                              key={enq.id}
                              className="transition-colors hover:bg-muted/20"
                            >
                              <TableCell className="font-medium">{enq.id}</TableCell>
                              <TableCell>{enq.customer_id}</TableCell>
                              <TableCell>{enq.product_spec}</TableCell>
                              <TableCell>{enq.created_at}</TableCell>
                              <TableCell>
                                <Badge
                                  variant={enq.status === "Pending Quote" ? "secondary" : "outline"}
                                  className="bg-background shadow-sm"
                                >
                                  {enq.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="hover:bg-primary/10 hover:text-primary"
                                >
                                  View
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                          {enquiries.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                                No enquiries found.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === "production" && (
              <Card className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl">
                <CardHeader>
                  <CardTitle>Production Planning & Execution</CardTitle>
                  <CardDescription>
                    Track manufacturing tasks and machine allocation.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {tasksLoading ? (
                    <TableSkeleton cols={6} />
                  ) : (
                    <div className="overflow-hidden rounded-lg border border-border/50">
                      <Table>
                        <TableHeader className="bg-muted/30">
                          <TableRow>
                            <TableHead className="font-medium">Task ID</TableHead>
                            <TableHead className="font-medium">Order</TableHead>
                            <TableHead className="font-medium">Machine</TableHead>
                            <TableHead className="font-medium">Status</TableHead>
                            <TableHead className="font-medium">Progress</TableHead>
                            <TableHead className="text-right font-medium">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {optimisticTasks.map((task) => (
                            <TableRow
                              key={task.id}
                              className="transition-colors hover:bg-muted/20"
                            >
                              <TableCell className="font-medium">{task.id}</TableCell>
                              <TableCell>{task.order_id}</TableCell>
                              <TableCell>{task.machine_id}</TableCell>
                              <TableCell>
                                <Badge
                                  variant={task.status === "In Progress" ? "default" : task.status === "Completed" ? "outline" : "secondary"}
                                  className={task.status === "In Progress" ? "shadow-sm" : "bg-background shadow-sm"}
                                >
                                  {task.status}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <span className="text-sm font-medium">{task.progress || 0}%</span>
                                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary/50">
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${task.progress || 0}%` }}
                                      transition={{ duration: 1, ease: "easeOut" }}
                                      className="h-full rounded-full bg-primary"
                                    />
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                {task.status !== "Completed" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleUpdateTaskStatus(task.id, task.status === "Scheduled" ? "In Progress" : "Completed")}
                                    className="h-8 px-2 text-xs"
                                  >
                                    {task.status === "Scheduled" ? "Start" : "Complete"}
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                          {optimisticTasks.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                                No production tasks found.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === "materials" && (
              <Card className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl">
                <CardHeader>
                  <CardTitle>Raw Material Forecast</CardTitle>
                  <CardDescription>
                    Forecasted inventory requirement from historical spring orders (with 5% wastage).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {rawMaterialForecastLoading ? (
                    <div className="space-y-4">
                      <Skeleton className="h-24 w-full rounded-xl" />
                      <Skeleton className="h-80 w-full rounded-xl" />
                    </div>
                  ) : rawMaterialForecast ? (
                    <>
                      <div className="grid gap-4 md:grid-cols-4">
                        <div className="rounded-xl border border-border/40 bg-background/80 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Forecast Horizon</p>
                          <p className="mt-1 text-lg font-semibold">{rawMaterialForecast.parameters.horizon_days} days</p>
                        </div>
                        <div className="rounded-xl border border-border/40 bg-background/80 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Materials Tracked</p>
                          <p className="mt-1 text-lg font-semibold">{rawMaterialForecast.summary.materials_tracked}</p>
                        </div>
                        <div className="rounded-xl border border-border/40 bg-background/80 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Total Forecast Requirement</p>
                          <p className="mt-1 text-lg font-semibold">{rawMaterialForecast.summary.total_forecast_required_kg.toLocaleString()} kg</p>
                        </div>
                        <div className="rounded-xl border border-border/40 bg-background/80 p-4">
                          <p className="text-xs font-medium text-muted-foreground">Recommended Purchase</p>
                          <p className="mt-1 text-lg font-semibold">{rawMaterialForecast.summary.total_recommended_purchase_kg.toLocaleString()} kg</p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/40 bg-muted/10 p-5">
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <h3 className="text-sm font-semibold text-foreground">
                            Top 10 Raw Materials by Forecast Requirement
                          </h3>
                          <Button size="sm" variant="outline" onClick={() => loadRawMaterialForecast()}>
                            Refresh
                          </Button>
                        </div>

                        <div className="space-y-3">
                          {rawMaterialForecast.top_ten.length > 0 ? (
                            rawMaterialForecast.top_ten.map((item) => {
                              const widthPercent = (item.forecast_required_kg / maxForecastSeries) * 100;
                              return (
                                <div key={item.material_id} className="space-y-1">
                                  <div className="flex items-center justify-between text-sm">
                                    <span className="font-medium text-foreground">{item.material_name}</span>
                                    <span className="text-muted-foreground">
                                      {item.forecast_required_kg.toLocaleString()} kg
                                    </span>
                                  </div>
                                  <div className="h-2 overflow-hidden rounded-full bg-secondary/60">
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${Math.max(widthPercent, 2)}%` }}
                                      transition={{ duration: 0.6, ease: "easeOut" }}
                                      className={cn(
                                        "h-full rounded-full",
                                        item.status === "critical"
                                          ? "bg-red-500"
                                          : item.status === "warning"
                                            ? "bg-amber-500"
                                            : "bg-emerald-500"
                                      )}
                                    />
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-sm text-muted-foreground">No historical completed orders found for forecasting.</p>
                          )}
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-lg border border-border/50">
                        <Table>
                          <TableHeader className="bg-muted/30">
                            <TableRow>
                              <TableHead>Material</TableHead>
                              <TableHead>Forecast (kg)</TableHead>
                              <TableHead>Current Stock (kg)</TableHead>
                              <TableHead>Projected Stock (kg)</TableHead>
                              <TableHead>Recommended Purchase (kg)</TableHead>
                              <TableHead>Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {rawMaterialForecast.top_ten.map((item) => (
                              <TableRow key={`row-${item.material_id}`}>
                                <TableCell className="font-medium">{item.material_name}</TableCell>
                                <TableCell>{item.forecast_required_kg.toLocaleString()}</TableCell>
                                <TableCell>{item.current_stock_kg.toLocaleString()}</TableCell>
                                <TableCell>{item.projected_stock_kg.toLocaleString()}</TableCell>
                                <TableCell>{item.recommended_purchase_kg.toLocaleString()}</TableCell>
                                <TableCell>
                                  <Badge
                                    className={cn(
                                      "border",
                                      item.status === "critical"
                                        ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                                        : item.status === "warning"
                                          ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                                          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    )}
                                  >
                                    {item.status}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                            {rawMaterialForecast.top_ten.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                                  No forecast rows available.
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">No forecast data available.</p>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === "maintenance" && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                {maintenanceLoading ? (
                  Array.from({ length: 2 }).map((_, index) => (
                    <Card
                      key={index}
                      className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl"
                    >
                      <CardHeader>
                        <Skeleton className="h-6 w-40" />
                        <Skeleton className="h-4 w-64" />
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <Skeleton className="h-20 w-full rounded-xl" />
                        <Skeleton className="h-24 w-full rounded-xl" />
                        <Skeleton className="h-10 w-36" />
                      </CardContent>
                    </Card>
                  ))
                ) : maintenanceMachines.length > 0 ? (
                  maintenanceMachines.map((machine) => (
                    <Card
                      key={machine.machine_id}
                      className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl"
                    >
                      <CardHeader className="gap-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              <Wrench className="h-5 w-5 text-primary" />
                              {machine.name}
                            </CardTitle>
                            <CardDescription className="mt-1">
                              {machine.type} machine • {machine.status}
                            </CardDescription>
                          </div>
                          <Badge className={cn("border shadow-sm", getSeverityClasses(machine.severity))}>
                            {getSeverityLabel(machine.severity)}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-5">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="rounded-xl border border-border/40 bg-muted/20 p-4">
                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              Last maintenance
                            </p>
                            <p className="mt-2 text-sm font-semibold text-foreground">
                              {formatDateTime(machine.last_maintenance_at)}
                            </p>
                          </div>
                          <div className="rounded-xl border border-border/40 bg-muted/20 p-4">
                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              Scheduled maintenance
                            </p>
                            <p className="mt-2 text-sm font-semibold text-foreground">
                              {machine.scheduled_maintenance_at
                                ? formatDateTime(machine.scheduled_maintenance_at)
                                : machine.severity === "critical"
                                  ? "Due immediately"
                                  : "Pending more production data"}
                            </p>
                          </div>
                          <div className="rounded-xl border border-border/40 bg-muted/20 p-4">
                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              Estimated output used
                            </p>
                            <p className="mt-2 text-sm font-semibold text-foreground">
                              {machine.usage_since_maintenance.toLocaleString()} / {machine.maintenance_threshold.toLocaleString()} springs
                            </p>
                          </div>
                        </div>

                        <div className="rounded-xl border border-border/40 bg-background/80 p-4">
                          <div className="mb-3 flex items-center justify-between gap-3 text-sm">
                            <span className="font-medium text-foreground">Maintenance threshold</span>
                            <span className="text-muted-foreground">
                              {machine.utilization_percent}% utilized • {machine.remaining_capacity.toLocaleString()} springs left
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-secondary/50">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(machine.utilization_percent, 100)}%` }}
                              transition={{ duration: 0.5, ease: "easeOut" }}
                              className={cn(
                                "h-full rounded-full",
                                machine.severity === "critical"
                                  ? "bg-red-500"
                                  : machine.severity === "warning"
                                    ? "bg-amber-500"
                                    : machine.severity === "inactive"
                                      ? "bg-slate-500"
                                      : "bg-emerald-500"
                              )}
                            />
                          </div>
                          <p className="mt-3 text-sm text-muted-foreground">
                            Warning threshold starts at {machine.maintenance_warning_threshold.toLocaleString()} estimated springs.
                          </p>
                        </div>

                        <div className="rounded-xl border border-border/40 bg-muted/10 p-4">
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Action needed
                          </p>
                          <p className="mt-2 text-sm font-medium text-foreground">
                            {machine.action_needed}
                          </p>
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-sm font-semibold text-foreground">
                              Assigned products
                            </h3>
                            <span className="text-xs text-muted-foreground">
                              {machine.active_assignments.length} active assignment{machine.active_assignments.length === 1 ? "" : "s"}
                            </span>
                          </div>
                          {machine.active_assignments.length > 0 ? (
                            <div className="space-y-2">
                              {machine.active_assignments.map((assignment) => (
                                <div
                                  key={assignment.task_id}
                                  className="flex flex-col gap-2 rounded-xl border border-border/40 bg-background/80 p-3 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div>
                                    <p className="text-sm font-medium text-foreground">
                                      {assignment.part_number || `Order #${assignment.order_id}`}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Task #{assignment.task_id} • {assignment.estimated_springs_produced.toLocaleString()} estimated springs
                                    </p>
                                  </div>
                                  <Badge variant="outline" className="w-fit bg-background shadow-sm">
                                    {assignment.status} • {assignment.progress}%
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-xl border border-dashed border-border/50 bg-muted/10 p-4 text-sm text-muted-foreground">
                              No products are currently assigned to this machine.
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            onClick={() => handleRecordMaintenance(machine.machine_id)}
                            disabled={maintenanceUpdatingId === machine.machine_id}
                          >
                            {maintenanceUpdatingId === machine.machine_id
                              ? "Saving..."
                              : "Mark maintenance complete"}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <Card className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl xl:col-span-2">
                    <CardHeader>
                      <CardTitle>Machine maintenance</CardTitle>
                      <CardDescription>
                        Maintenance notifications appear here once machines are configured.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex h-40 items-center justify-center border-t border-border/40 bg-muted/10 text-sm text-muted-foreground">
                      No maintenance data available.
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {(activeTab === "quality" || activeTab === "logistics") && (
              <Card className="border-border/40 bg-background/60 shadow-sm backdrop-blur-xl">
                <CardHeader>
                  <CardTitle>
                    {TABS.find((t) => t.id === activeTab)?.label}
                  </CardTitle>
                  <CardDescription>Module coming soon.</CardDescription>
                </CardHeader>
                <CardContent className="flex h-32 items-center justify-center border-t border-border/40 bg-muted/10">
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4" /> Work in progress
                  </p>
                </CardContent>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
