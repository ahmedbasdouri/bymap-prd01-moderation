import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Action, AuditEntry, City, Page, RelatedReport, ReportDetail, ReportListItem, ReportQuery, Stats,
} from './models';

/** Tous les appels à l'API passent par ce service. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  cities(): Observable<{ items: City[] }> {
    return this.http.get<{ items: City[] }>('/api/cities');
  }

  reports(query: ReportQuery): Observable<Page<ReportListItem>> {
    return this.http.get<Page<ReportListItem>>('/api/reports', { params: toParams({ ...query }) });
  }

  report(id: string): Observable<{ report: ReportDetail; related: RelatedReport[] }> {
    return this.http.get<{ report: ReportDetail; related: RelatedReport[] }>(`/api/reports/${id}`);
  }

  decide(id: string, action: Action, motive: string): Observable<{ closedReports: number }> {
    return this.http.post<{ closedReports: number }>(`/api/reports/${id}/decision`, { action, motive });
  }

  stats(days: number, city?: string): Observable<Stats> {
    return this.http.get<Stats>('/api/stats', { params: toParams({ days, city }) });
  }

  audit(page: number, action?: string): Observable<Page<AuditEntry>> {
    return this.http.get<Page<AuditEntry>>('/api/audit', { params: toParams({ page, action }) });
  }
}

/** Ignore les filtres vides pour ne pas envoyer "?city=" à l'API. */
function toParams(values: Record<string, string | number | undefined | null>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
  }
  return params;
}
