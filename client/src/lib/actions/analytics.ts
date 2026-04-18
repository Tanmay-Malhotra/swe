import { fetchApi } from "@/lib/api";

export interface FinancialAnalytics {
  total_revenue: number;
  total_cost: number;
  total_profit: number;
  invoices_count: number;
}

export interface ProductionAnalytics {
  total_tasks: number;
  completed_tasks: number;
  in_progress_tasks: number;
  pending_qc: number;
}

export interface RawMaterialForecastItem {
  material_id: number;
  material_name: string;
  historical_consumed_kg: number;
  avg_daily_consumption_kg: number;
  forecast_required_kg: number;
  current_stock_kg: number;
  projected_stock_kg: number;
  safety_stock_kg: number;
  recommended_purchase_kg: number;
  status: "healthy" | "warning" | "critical";
}

export interface RawMaterialForecast {
  parameters: {
    horizon_days: number;
    lookback_days: number;
    wastage_percent: number;
  };
  summary: {
    materials_tracked: number;
    total_forecast_required_kg: number;
    total_current_stock_kg: number;
    total_recommended_purchase_kg: number;
  };
  materials: RawMaterialForecastItem[];
  top_ten: RawMaterialForecastItem[];
  chart_data: {
    chart_type: "bar";
    labels: string[];
    series: number[];
  };
}

/**
 * Fetch financial analytics data.
 */
export async function getFinancialAnalytics(): Promise<FinancialAnalytics> {
  return fetchApi<FinancialAnalytics>("/analytics/financials");
}

/**
 * Fetch production analytics data.
 */
export async function getProductionAnalytics(): Promise<ProductionAnalytics> {
  return fetchApi<ProductionAnalytics>("/analytics/production");
}

/**
 * Forecast raw material usage from historical spring orders/tasks.
 */
export async function getRawMaterialForecast(
  horizonDays = 30,
  lookbackDays = 90,
  wastagePercent = 5
): Promise<RawMaterialForecast> {
  const params = new URLSearchParams({
    horizon_days: String(horizonDays),
    lookback_days: String(lookbackDays),
    wastage_percent: String(wastagePercent),
  });

  return fetchApi<RawMaterialForecast>(`/analytics/raw-material-forecast?${params.toString()}`);
}
