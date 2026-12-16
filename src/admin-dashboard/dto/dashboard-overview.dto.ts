import type { PurchaseStatus } from '../../generated/enums';

export class DashboardOverviewDto {
  users: number;
  publishedCourses: number;
  activePlans: number;
  activeSubscriptions: number;
  completedLessons: number;
  reviews: number;
  certificates: number;
  orders: { status: PurchaseStatus; count: number }[];
  paidSales: { currency: string; total: string }[];
}
