import { Component, OnInit, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { map } from 'rxjs/operators';

const API = 'https://localhost:7001/api';
const h = () => new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` });

// ─── WATER ────────────────────────────────────────────────
@Component({ selector: 'app-water', standalone: true, imports: [CommonModule, FormsModule, DecimalPipe],
  template: `
    <div class="page-header fade-up"><div><h1>💧 Water Tracker</h1><p>Stay hydrated every day</p></div></div>
    <div class="grid-2">
      <div class="card fade-up">
        <div style="display:flex;align-items:center;gap:24px;margin-bottom:16px">
          <svg viewBox="0 0 80 160" width="80" height="160">
            <rect x="20" y="8" width="40" height="16" rx="4" fill="var(--border)"/>
            <rect x="8" y="24" width="64" height="128" rx="16" fill="var(--border)"/>
            <clipPath id="bc2"><rect x="8" y="24" width="64" height="128" rx="16"/></clipPath>
            <rect x="8" [attr.y]="24+(1-pct/100)*128" width="64" [attr.height]="pct/100*128" fill="var(--accent2)" opacity=".75" clip-path="url(#bc2)" style="transition:all .6s"/>
            <text x="40" y="92" text-anchor="middle" font-size="14" fill="white" font-weight="bold">{{ pct }}%</text>
          </svg>
          <div>
            <div style="margin-bottom:10px"><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Consumed</div><div style="font-size:1.4rem;font-weight:800;color:var(--accent2)">{{ t()?.totalMl | number:'1.0-0' }}ml</div></div>
            <div style="margin-bottom:10px"><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Goal</div><div style="font-size:1.1rem;font-weight:700">{{ t()?.goalMl | number:'1.0-0' }}ml</div></div>
            <div><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Remaining</div><div style="font-size:1.1rem;font-weight:700;color:var(--accent)">{{ rem() | number:'1.0-0' }}ml</div></div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
          @for (g of glasses; track $index) {
            <button (click)="log(250)" [style.opacity]="g?1:0.2" style="background:none;border:none;cursor:pointer;font-size:1.5rem;transition:all .2s">💧</button>
          }
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" (click)="log(200)">+200ml</button>
          <button class="btn btn-outline btn-sm" (click)="log(250)">+250ml</button>
          <button class="btn btn-outline btn-sm" (click)="log(500)">+500ml</button>
          <input type="number" class="form-control" [(ngModel)]="custom" style="width:100px"/>
          <button class="btn btn-primary btn-sm" (click)="log(custom)">Add</button>
        </div>
      </div>
      <div class="card fade-up-1">
        <div style="font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:14px">Today's Log</div>
        @for (l of t()?.logs ?? []; track l.waterLogId) {
          <div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)">
            <span style="color:var(--muted);font-size:.85rem;width:70px">{{ l.loggedAt | date:'h:mm a' }}</span>
            <span style="font-weight:700;color:var(--accent2)">{{ l.amountMl }}ml</span>
          </div>
        }
        @if (!t()?.logs?.length) { <div class="empty-state"><span class="ei">💧</span><p>No water logged yet</p></div> }
      </div>
    </div>
  `
})
export class WaterComponent implements OnInit {
  t = signal<any>(null);
  custom = 300;
  glasses: boolean[] = Array(8).fill(false);
  get pct() { const d = this.t(); return d ? Math.min(100, Math.round(d.totalMl/d.goalMl*100)) : 0; }
  rem = () => Math.max(0, (this.t()?.goalMl ?? 2500) - (this.t()?.totalMl ?? 0));
  constructor(private http: HttpClient) {}
  ngOnInit() { this.load(); }
  load() { this.http.get<any>(`${API}/water-log/today`, { headers: h() }).pipe(map((r:any)=>r.data)).subscribe((w:any)=>{ this.t.set(w); const f=Math.floor(w.totalMl/250); this.glasses=Array(8).fill(false).map((_:any,i:number)=>i<f); }); }
  log(ml: number) { this.http.post<any>(`${API}/water-log`, { amountMl:ml }, { headers:h() }).subscribe(()=>this.load()); }
}

// ─── WEIGHT ───────────────────────────────────────────────
@Component({ selector: 'app-weight', standalone: true, imports: [CommonModule, FormsModule, DecimalPipe],
  template: `
    <div class="page-header fade-up"><div><h1>⚖️ Weight Log</h1><p>Track your weight journey</p></div></div>
    <div class="grid-2">
      <div class="card fade-up">
        <h3 style="margin-bottom:16px;font-size:1rem">Log Weight</h3>
        <div class="form-group"><label class="form-label">Weight (kg)</label><input type="number" class="form-control" [(ngModel)]="kg" placeholder="70.5" step=".1"/></div>
        <div class="form-group"><label class="form-label">Notes (optional)</label><input class="form-control" [(ngModel)]="notes" placeholder="Feeling good..."/></div>
        <button class="btn btn-primary" (click)="logW()" [disabled]="loading()">{{ loading()?'Logging...':'Log Weight' }}</button>
        @if (ok()) { <div style="margin-top:10px;color:var(--accent);font-weight:600">✅ Weight logged!</div> }
      </div>
      <div class="card fade-up-1">
        <h3 style="margin-bottom:14px;font-size:1rem">History (30 days)</h3>
        @for (l of hist(); track l.weightLogId) {
          <div style="display:flex;gap:12px;padding:8px 12px;border-radius:8px;background:var(--bg);margin-bottom:6px">
            <span style="color:var(--muted);font-size:.85rem;width:60px">{{ l.loggedAt | date:'d MMM' }}</span>
            <span style="font-weight:700">{{ l.weightKg | number:'1.1-1' }} kg</span>
            <span style="color:var(--muted);font-size:.82rem">{{ l.notes }}</span>
          </div>
        }
        @if (!hist().length) { <div class="empty-state"><span class="ei">⚖️</span><p>No weight logged yet</p></div> }
      </div>
    </div>
  `
})
export class WeightComponent implements OnInit {
  hist = signal<any[]>([]);
  loading = signal(false); ok = signal(false);
  kg = 0; notes = '';
  constructor(private http: HttpClient) {}
  ngOnInit() { this.fetch(); }
  fetch() { this.http.get<any>(`${API}/weight-log/history?days=30`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.hist.set(d.logs??[])); }
  logW() {
    if (!this.kg) return;
    this.loading.set(true);
    this.http.post<any>(`${API}/weight-log`, { weightKg:this.kg, notes:this.notes }, { headers:h() }).subscribe({ next:()=>{ this.loading.set(false); this.ok.set(true); this.fetch(); setTimeout(()=>this.ok.set(false),3000); }, error:()=>this.loading.set(false) });
  }
}

// ─── ANALYTICS ────────────────────────────────────────────
@Component({ selector: 'app-analytics', standalone: true, imports: [CommonModule, DecimalPipe],
  template: `
    <div class="page-header fade-up">
      <div><h1>📊 Analytics</h1><p>Your nutrition trends</p></div>
      <div style="display:flex;gap:8px">
        <button class="chip" [class.active]="days===7" (click)="setPeriod(7)">7 Days</button>
        <button class="chip" [class.active]="days===30" (click)="setPeriod(30)">30 Days</button>
      </div>
    </div>
    <div class="grid-4 fade-up">
      <div class="card"><div style="font-size:1.8rem;margin-bottom:6px">🔥</div><div style="font-size:1.4rem;font-weight:800;color:var(--accent)">{{ s()?.avgDailyCalories | number:'1.0-0' }}</div><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Avg Kcal/Day</div></div>
      <div class="card fade-up-1"><div style="font-size:1.8rem;margin-bottom:6px">💧</div><div style="font-size:1.4rem;font-weight:800;color:var(--accent2)">{{ s()?.avgWaterMl | number:'1.0-0' }}</div><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Avg Water ml</div></div>
      <div class="card fade-up-2"><div style="font-size:1.8rem;margin-bottom:6px">🏆</div><div style="font-size:.95rem;font-weight:800;color:var(--accent)">{{ s()?.bestDay }}</div><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Best Day</div></div>
      <div class="card fade-up-3"><div style="font-size:1.8rem;margin-bottom:6px">🔥</div><div style="font-size:1.4rem;font-weight:800;color:var(--warn)">{{ s()?.streak }}</div><div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Day Streak</div></div>
    </div>
    <div class="grid-2" style="margin-top:20px">
      <div class="card fade-up-1">
        <div style="font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:14px">Daily Calories ({{ days }}d)</div>
        <div style="display:flex;align-items:flex-end;gap:4px;height:140px">
          @for (pt of trend(); track pt.date) {
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px">
              <div style="width:100%;border-radius:4px 4px 0 0;min-height:4px;transition:height .8s" [style.height.%]="barH(pt.calories)" [style.background]="barC(pt.calories)"></div>
              <div style="font-size:.6rem;color:var(--muted)">{{ pt.date | date:'d' }}</div>
            </div>
          }
        </div>
        <div style="display:flex;gap:14px;font-size:.75rem;font-weight:600;margin-top:8px">
          <span style="color:var(--accent)">■ Under</span><span style="color:var(--warn)">■ Near</span><span style="color:var(--danger)">■ Over</span>
        </div>
      </div>
      <div class="card fade-up-2">
        <div style="font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:14px">Meal Distribution</div>
        @if (dist()) {
          <div style="display:flex;align-items:center;gap:20px">
            <svg viewBox="0 0 200 200" width="160" height="160">
              @for (sg of segs; track sg.label) {
                <circle cx="100" cy="100" r="70" fill="none" [attr.stroke]="sg.color" stroke-width="32"
                  [attr.stroke-dasharray]="sg.dash+' '+(440-sg.dash)" [attr.stroke-dashoffset]="sg.off" transform="rotate(-90 100 100)" style="transition:all .8s"/>
              }
            </svg>
            <div style="display:flex;flex-direction:column;gap:10px">
              @for (sg of segs; track sg.label) {
                <div style="display:flex;align-items:center;gap:8px;font-size:.85rem">
                  <div style="width:12px;height:12px;border-radius:3px" [style.background]="sg.color"></div>
                  <span>{{ sg.label }}</span>
                  <span style="margin-left:auto;font-weight:700">{{ sg.pct }}%</span>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class AnalyticsComponent implements OnInit {
  days = 7;
  s = signal<any>(null); dist = signal<any>(null); trend = signal<any[]>([]);
  segs: any[] = [];
  goalCal = JSON.parse(localStorage.getItem('user') ?? '{}')?.dailyCalorieGoal ?? 2000;
  constructor(private http: HttpClient) {}
  ngOnInit() { this.load(); }
  setPeriod(d: number) { this.days=d; this.load(); }
  load() {
    this.http.get<any>(`${API}/analytics/weekly-summary`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.s.set(d));
    this.http.get<any>(`${API}/analytics/trend?days=${this.days}`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.trend.set(d));
    this.http.get<any>(`${API}/analytics/meal-distribution`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>{
      this.dist.set(d);
      const arr=[{label:'Breakfast',pct:d.breakfastPercent,color:'#fdcb6e'},{label:'Lunch',pct:d.lunchPercent,color:'#00b894'},{label:'Snacks',pct:d.snacksPercent,color:'#a29bfe'},{label:'Dinner',pct:d.dinnerPercent,color:'#0090d4'}];
      let off=0; this.segs=arr.map((s:any)=>{ const dash=s.pct/100*440; const seg={...s,dash,off:440-off}; off+=dash; return seg; });
    });
  }
  barH(c: number) { return Math.round(c/Math.max(...this.trend().map((d:any)=>d.calories),this.goalCal,1)*100); }
  barC(c: number) { const p=c/this.goalCal*100; return p>105?'var(--danger)':p>90?'var(--warn)':'var(--accent)'; }
}

// ─── ML INSIGHTS ──────────────────────────────────────────
@Component({ selector: 'app-ml-insights', standalone: true, imports: [CommonModule],
  template: `
    <div class="page-header fade-up"><div><h1>🤖 AI Insights</h1><p>Powered by Python ML — scikit-learn + FastAPI</p></div></div>
    <div class="grid-2">
      <div class="card fade-up">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          <span style="font-size:1.8rem">💡</span>
          <div>
            <h3 style="font-size:1rem;margin:0">Personalized Plan</h3>
            <div style="font-size:.75rem;color:var(--muted)">Python ML · scikit-learn</div>
          </div>
        </div>
        @if (sugg()) {
          <p style="color:var(--text2);font-size:.9rem;margin-bottom:14px;line-height:1.6">{{ sugg().summary }}</p>
          <div style="display:flex;gap:14px;background:var(--bg);padding:12px;border-radius:10px;margin-bottom:14px">
            <div style="text-align:center"><div style="font-size:.72rem;color:var(--muted);font-weight:700;text-transform:uppercase">Your Avg</div><div style="font-size:1.1rem;font-weight:800">{{ sugg().currentAvgCalories | number:'1.0-0' }} kcal</div></div>
            <div style="color:var(--muted);align-self:center;font-size:1.2rem">→</div>
            <div style="text-align:center"><div style="font-size:.72rem;color:var(--muted);font-weight:700;text-transform:uppercase">Target</div><div style="font-size:1.1rem;font-weight:800;color:var(--accent)">{{ sugg().targetCalories | number:'1.0-0' }} kcal</div></div>
          </div>
          @if (sugg().weeksToGoal) {
            <div style="background:rgba(0,144,212,.08);color:var(--accent2);padding:10px 14px;border-radius:8px;font-size:.85rem;font-weight:600;margin-bottom:14px">
              📅 Estimated {{ sugg().weeksToGoal }} weeks to reach your goal
            </div>
          }
          <ul style="list-style:none;display:flex;flex-direction:column;gap:8px">
            @for (a of sugg().actionItems; track $index) {
              <li style="font-size:.87rem;display:flex;gap:8px;align-items:flex-start">
                <span style="color:var(--accent);flex-shrink:0;font-weight:700" [style.color]="a.priority==='High'?'var(--danger)':a.priority==='Medium'?'var(--warn)':'var(--accent)'">{{ a.priority==='High'?'🔴':a.priority==='Medium'?'🟡':'🟢' }}</span>
                {{ a.action }}
              </li>
            }
          </ul>
        } @else if (mlDown()) {
          <div class="empty-state"><span class="ei">🔌</span><p>Python ML service offline<br><small>Run: cd python-ml && uvicorn main:app</small></p></div>
        }
      </div>

      <div class="card fade-up-1">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          <span style="font-size:1.8rem">⚠️</span>
          <div>
            <h3 style="font-size:1rem;margin:0">Anomaly Detection</h3>
            <div style="font-size:.75rem;color:var(--muted)">Python ML · Isolation Forest</div>
          </div>
        </div>
        @if (anom()) {
          <div style="background:var(--bg);padding:10px 14px;border-radius:8px;margin-bottom:14px">
            <div style="font-size:.78rem;color:var(--muted);font-weight:700;text-transform:uppercase">Risk Score</div>
            <div style="height:8px;border-radius:4px;background:var(--border);overflow:hidden;margin-top:6px">
              <div style="height:100%;border-radius:4px;transition:width .8s"
                [style.width.%]="anom().riskScore"
                [style.background]="anom().riskScore>60?'var(--danger)':anom().riskScore>30?'var(--warn)':'var(--accent)'"></div>
            </div>
            <div style="font-size:.8rem;margin-top:4px;font-weight:600">{{ anom().riskScore | number:'1.0-0' }}/100 — {{ anom().overallPattern }}</div>
          </div>
          @if (anom().anomalies.length) {
            <div style="display:flex;flex-direction:column;gap:8px">
              @for (a of anom().anomalies; track $index) {
                <div style="display:flex;gap:12px;padding:10px 12px;border-radius:8px;background:var(--bg)"
                  [style.border-left]="'4px solid '+(a.severity==='High'?'var(--danger)':a.severity==='Medium'?'var(--warn)':'var(--border)')">
                  <span style="font-size:.8rem;font-weight:700;color:var(--muted);width:48px;flex-shrink:0">{{ a.date | date:'d MMM' }}</span>
                  <div style="flex:1"><div style="font-weight:700;font-size:.85rem">{{ a.anomalyType }}</div><div style="font-size:.8rem;color:var(--text2)">{{ a.message }}</div></div>
                  <span class="badge" [class]="a.severity==='High'?'badge-danger':a.severity==='Medium'?'badge-warning':'badge-muted'">{{ a.severity }}</span>
                </div>
              }
            </div>
          } @else {
            <div class="empty-state"><span class="ei">✅</span><p>No anomalies detected!</p></div>
          }
        } @else if (mlDown()) {
          <div class="empty-state"><span class="ei">🔌</span><p>Python ML service offline</p></div>
        }
      </div>
    </div>
  `
})
export class MlInsightsComponent implements OnInit {
  sugg = signal<any>(null);
  anom = signal<any>(null);
  mlDown = signal(false);
  constructor(private http: HttpClient) {}
  ngOnInit() {
    const uid = JSON.parse(localStorage.getItem('user') ?? '{}')?.userId ?? 0;
    this.http.get<any>(`${API}/ml/suggestions/${uid}`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe({ next:(d:any)=>this.sugg.set(d), error:()=>this.mlDown.set(true) });
    this.http.get<any>(`${API}/ml/anomaly-report/${uid}`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe({ next:(d:any)=>this.anom.set(d), error:()=>this.mlDown.set(true) });
  }
}

// ─── DIETITIAN ────────────────────────────────────────────
@Component({ selector: 'app-dietitian', standalone: true, imports: [CommonModule, FormsModule, DecimalPipe],
  template: `
    <div class="page-header fade-up"><div><h1>👨‍⚕️ Dietitian Panel</h1><p>Monitor and guide your clients</p></div></div>
    <div class="grid-2">
      <div class="card fade-up">
        <div style="font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:14px">Clients ({{ clients().length }})</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          @for (c of clients(); track c.userId) {
            <div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:10px;cursor:pointer;transition:all .15s"
              [style.background]="sel()?.userId===c.userId?'rgba(0,184,148,.07)':'var(--bg)'"
              [style.border]="sel()?.userId===c.userId?'1.5px solid var(--accent)':'1.5px solid transparent'"
              (click)="sel.set(c)">
              <div style="width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center">{{ c.name.charAt(0) }}</div>
              <div style="flex:1"><div style="font-weight:700;font-size:.9rem">{{ c.name }}</div><div style="font-size:.78rem;color:var(--muted)">Avg {{ c.avgCalories7Days | number:'1.0-0' }} kcal/day</div></div>
              <span class="badge" [class]="c.avgCalories7Days>c.dailyCalorieGoal?'badge-danger':'badge-success'">{{ c.avgCalories7Days>c.dailyCalorieGoal?'Over':'On Track' }}</span>
            </div>
          }
          @if (!clients().length) { <div class="empty-state"><span class="ei">👥</span><p>No clients yet</p></div> }
        </div>
      </div>
      <div class="card fade-up-1">
        @if (sel()) {
          <h3 style="margin-bottom:14px;font-size:1rem">{{ sel().name }}</h3>
          <div style="display:flex;gap:14px;margin-bottom:16px">
            <div style="flex:1;background:var(--bg);padding:12px;border-radius:10px"><div style="font-size:.75rem;color:var(--muted);font-weight:700;text-transform:uppercase">Goal</div><div style="font-size:1.1rem;font-weight:800">{{ sel().dailyCalorieGoal | number:'1.0-0' }} kcal</div></div>
            <div style="flex:1;background:var(--bg);padding:12px;border-radius:10px"><div style="font-size:.75rem;color:var(--muted);font-weight:700;text-transform:uppercase">7d Avg</div><div style="font-size:1.1rem;font-weight:800">{{ sel().avgCalories7Days | number:'1.0-0' }} kcal</div></div>
          </div>
          <div class="form-group"><label class="form-label">Send Advice / Correction</label><textarea class="form-control" [(ngModel)]="msg" rows="3" placeholder="Write dietary advice..."></textarea></div>
          <button class="btn btn-primary" (click)="send()" [disabled]="sending()">{{ sending()?'Sending...':'📤 Send' }}</button>
          @if (sent()) { <div style="margin-top:10px;color:var(--accent);font-weight:600">✅ Message sent!</div> }
        } @else {
          <div class="empty-state"><span class="ei">👆</span><p>Select a client to get started</p></div>
        }
      </div>
    </div>
  `
})
export class DietitianComponent implements OnInit {
  clients = signal<any[]>([]);
  sel = signal<any>(null);
  sending = signal(false); sent = signal(false);
  msg = '';
  constructor(private http: HttpClient) {}
  ngOnInit() { this.http.get<any>(`${API}/dietitian/clients`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.clients.set(d??[])); }
  send() {
    if (!this.sel()||!this.msg) return;
    this.sending.set(true);
    this.http.post<any>(`${API}/dietitian/correction`, { userId:this.sel().userId, message:this.msg }, { headers:h() }).subscribe({ next:()=>{ this.sending.set(false); this.sent.set(true); this.msg=''; setTimeout(()=>this.sent.set(false),3000); }, error:()=>this.sending.set(false) });
  }
}

// ─── ADMIN ────────────────────────────────────────────────
@Component({ selector: 'app-admin', standalone: true, imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header fade-up"><div><h1>🛡️ Admin Panel</h1><p>System management</p></div></div>
    <div class="card fade-up">
      <div style="font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:14px">Users ({{ users().length }})</div>
      <div style="display:grid;grid-template-columns:2fr 2fr 1fr 1fr;padding:8px 12px;font-size:.75rem;font-weight:700;text-transform:uppercase;color:var(--muted);border-bottom:2px solid var(--border)">
        <span>Name</span><span>Email</span><span>Role</span><span>Status</span>
      </div>
      @for (u of users(); track u.userId) {
        <div style="display:grid;grid-template-columns:2fr 2fr 1fr 1fr;padding:10px 12px;border-bottom:1px solid var(--border);font-size:.87rem;align-items:center">
          <span style="font-weight:700">{{ u.name }}</span>
          <span style="color:var(--muted)">{{ u.email }}</span>
          <select class="form-control" style="padding:4px 8px;font-size:.82rem;width:auto" [(ngModel)]="u.role" (change)="updateRole(u)">
            <option>User</option><option>Dietitian</option><option>Admin</option>
          </select>
          <span class="badge" [class]="u.isActive?'badge-success':'badge-danger'">{{ u.isActive?'Active':'Inactive' }}</span>
        </div>
      }
    </div>
    <div class="card" style="margin-top:20px">
      <div style="font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:14px">Pending Food Verifications ({{ pending().length }})</div>
      @if (pending().length) {
        @for (f of pending(); track f.foodId) {
          <div style="display:flex;align-items:center;gap:12px;padding:10px;background:var(--bg);border-radius:8px;margin-bottom:6px">
            <span style="font-weight:700;flex:1">{{ f.name }}</span>
            <span class="badge badge-muted">{{ f.category }}</span>
            <span style="color:var(--muted);font-size:.85rem">{{ f.caloriesPer100g }} kcal</span>
            <button class="btn btn-primary btn-sm" (click)="verify(f.foodId)">✅ Verify</button>
          </div>
        }
      } @else { <div class="empty-state"><span class="ei">✅</span><p>No pending verifications</p></div> }
    </div>
  `
})
export class AdminComponent implements OnInit {
  users = signal<any[]>([]);
  pending = signal<any[]>([]);
  constructor(private http: HttpClient) {}
  ngOnInit() {
    this.http.get<any>(`${API}/admin/users`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.users.set(d??[]));
    this.http.get<any>(`${API}/admin/food-items`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.pending.set(d??[]));
  }
  updateRole(u: any) { this.http.put<any>(`${API}/admin/users/${u.userId}/role`, { role:u.role }, { headers:h() }).subscribe(); }
  verify(id: number) { this.http.put<any>(`${API}/admin/food-items/${id}/verify`, {}, { headers:h() }).subscribe(()=>this.pending.update((f:any)=>f.filter((x:any)=>x.foodId!==id))); }
}

// ─── FOOD LOG ─────────────────────────────────────────────
@Component({ selector: 'app-food-log', standalone: true, imports: [CommonModule, FormsModule, DecimalPipe],
  template: `
    <div class="page-header fade-up"><div><h1>🍽️ Log Food</h1><p>Search and add meals</p></div></div>
    <div class="grid-2">
      <div class="card fade-up">
        <h3 style="margin-bottom:14px;font-size:1rem">Search and Add</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">
          @for (m of meals; track m.val) {
            <button class="chip" [class.active]="meal===m.val" (click)="meal=m.val">{{ m.icon }} {{ m.label }}</button>
          }
        </div>
        <div style="position:relative;margin-bottom:14px">
          <input class="form-control" placeholder="🔍 Search food (e.g. Roti, Dal, Rice)..." [(ngModel)]="q" (ngModelChange)="search($event)"/>
          @if (res().length) {
            <div style="position:absolute;top:calc(100% + 6px);left:0;right:0;background:var(--surface);border:1.5px solid var(--border);border-radius:12px;box-shadow:var(--shadow-h);z-index:10;max-height:260px;overflow-y:auto">
              @for (f of res(); track f.foodId) {
                <button (click)="pick(f)" style="display:block;width:100%;padding:11px 14px;background:none;border:none;text-align:left;cursor:pointer;border-bottom:1px solid var(--border);transition:background .15s;&:hover{background:var(--bg)}">
                  <div style="font-weight:600;font-size:.9rem">{{ f.name }}</div>
                  <div style="font-size:.78rem;color:var(--muted)">{{ f.category }} · {{ f.caloriesPer100g | number:'1.0-0' }} kcal/100g · P:{{ f.proteinPer100g }}g</div>
                </button>
              }
            </div>
          }
        </div>
        @if (sel()) {
          <div style="background:var(--bg);border-radius:12px;padding:16px">
            <div style="font-weight:700;font-size:.95rem;margin-bottom:12px">{{ sel().name }}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
              <div class="form-group"><label class="form-label">Amount</label><input type="number" class="form-control" [(ngModel)]="portion" (ngModelChange)="calc()" min="1"/></div>
              <div class="form-group"><label class="form-label">Unit</label>
                <select class="form-control" [(ngModel)]="unit" (ngModelChange)="calc()">
                  <option>Grams</option><option>Unit</option><option>Plate</option><option>Cup</option>
                </select></div>
            </div>
            <div style="background:var(--surface);padding:12px;border-radius:8px;text-align:center;margin-bottom:12px">
              <div style="font-family:system-ui;font-size:1.5rem;font-weight:800;color:var(--accent)">{{ pCal | number:'1.0-0' }} kcal</div>
              <div style="display:flex;justify-content:center;gap:16px;font-size:.82rem;font-weight:700;margin-top:4px">
                <span style="color:var(--accent2)">P {{ pP | number:'1.0-1' }}g</span>
                <span style="color:var(--warn)">C {{ pC | number:'1.0-1' }}g</span>
                <span style="color:#a29bfe">F {{ pF | number:'1.0-1' }}g</span>
                <span style="color:var(--muted)">Fiber {{ pFib | number:'1.0-1' }}g</span>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between">
              <button class="btn btn-ghost btn-sm" (click)="sel.set(null)">← Back</button>
              <button class="btn btn-primary" (click)="submit()" [disabled]="saving()">{{ saving()?'Logging...':'✅ Log to '+meal }}</button>
            </div>
          </div>
        }
        @if (toast()) { <div style="margin-top:12px;background:var(--navy);color:#fff;padding:12px 16px;border-radius:10px;font-weight:600">✅ {{ toast() }}</div> }
      </div>
      <div class="card fade-up-1">
        <h3 style="margin-bottom:14px;font-size:1rem">Recently Used</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          @for (r of recent(); track r.foodItemId) {
            <button (click)="qLog(r)" style="background:var(--bg);border:1.5px solid var(--border);border-radius:10px;padding:10px 12px;cursor:pointer;text-align:left;transition:all .2s;&:hover{border-color:var(--accent)}">
              <div style="font-weight:700;font-size:.85rem">{{ r.foodName }}</div>
              <div style="font-size:.75rem;color:var(--muted);margin-top:2px">{{ r.caloriesPer100g | number:'1.0-0' }} kcal/100g · used {{ r.useCount }}x</div>
            </button>
          }
        </div>
      </div>
    </div>
  `
})
export class FoodLogComponent implements OnInit {
  sel = signal<any>(null); res = signal<any[]>([]); recent = signal<any[]>([]);
  saving = signal(false); toast = signal('');
  q = ''; meal = 'Breakfast'; portion = 100; unit = 'Grams';
  pCal = 0; pP = 0; pC = 0; pF = 0; pFib = 0;
  private t: any;
  meals = [{ val:'Breakfast', label:'Breakfast', icon:'🌅' },{ val:'Lunch', label:'Lunch', icon:'☀️' },{ val:'Snacks', label:'Snacks', icon:'🍎' },{ val:'Dinner', label:'Dinner', icon:'🌙' }];
  constructor(private http: HttpClient) {}
  ngOnInit() { this.http.get<any>(`${API}/food-log/recent`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.recent.set(d??[])); }
  search(q: string) {
    clearTimeout(this.t);
    if (q.length<2) { this.res.set([]); return; }
    this.t = setTimeout(()=>this.http.get<any>(`${API}/food/search?q=${q}&limit=10`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.res.set(d??[])), 300);
  }
  pick(f: any) { this.sel.set(f); this.res.set([]); this.q=''; this.calc(); }
  calc() {
    const f=this.sel(); if(!f) return;
    const m=this.unit==='Grams'?this.portion/100:this.unit==='Unit'?1:this.unit==='Plate'?2.5:2.4;
    this.pCal=f.caloriesPer100g*m; this.pP=f.proteinPer100g*m; this.pC=f.carbsPer100g*m; this.pF=f.fatsPer100g*m; this.pFib=(f.fiberPer100g??0)*m;
  }
  submit() {
    const f=this.sel(); if(!f) return;
    this.saving.set(true);
    this.http.post<any>(`${API}/food-log`, { foodItemId:f.foodId, mealType:this.meal, portionSize:this.portion, portionUnit:this.unit }, { headers:h() }).subscribe({ next:()=>{ this.saving.set(false); this.sel.set(null); this.toast.set(f.name+' logged to '+this.meal+'!'); setTimeout(()=>this.toast.set(''),3000); this.http.get<any>(`${API}/food-log/recent`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.recent.set(d??[])); }, error:()=>this.saving.set(false) });
  }
  qLog(r: any) { this.http.get<any>(`${API}/food/search?q=${r.foodName}&limit=1`, { headers:h() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>{ if(d?.length){ this.sel.set(d[0]); this.calc(); } }); }
}
