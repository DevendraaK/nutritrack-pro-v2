import { Component, OnInit, signal } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { map } from 'rxjs/operators';

const API = 'https://localhost:7001/api';
const hdrs = () => new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` });

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  styles: [`
    .dc{display:grid;grid-template-columns:290px 1fr;gap:20px;margin:20px 0}
    .meal-grid{display:flex;flex-direction:column;gap:12px}
    .fi{display:flex;align-items:center;padding:8px 10px;border-radius:8px;background:var(--bg);margin-bottom:5px;gap:10px;&:hover{background:#e8eef5}}
    .modal-bg{position:fixed;inset:0;background:rgba(13,27,42,.5);display:flex;align-items:center;justify-content:center;z-index:200}
    .modal{background:var(--surface);border-radius:16px;width:440px;max-width:calc(100vw - 32px);box-shadow:0 20px 60px rgba(13,27,42,.2)}
    .sdrop{position:absolute;top:calc(100% + 6px);left:0;right:0;background:var(--surface);border:1.5px solid var(--border);border-radius:12px;box-shadow:var(--shadow-h);z-index:10;max-height:280px;overflow-y:auto}
    @media(max-width:900px){.dc{grid-template-columns:1fr}}
  `],
  template: `
    <div class="page-header fade-up">
      <div><h1>Good {{ greeting }}, {{ userName }}! 👋</h1><p>{{ today }}</p></div>
      <span class="badge badge-success">Goal: {{ goalCal | number }} kcal</span>
    </div>

    <div class="grid-4 fade-up">
      <div class="card stat-card">
        <div class="si" style="background:rgba(0,184,148,.1)">🔥</div>
        <div><div class="sv" style="color:var(--accent)">{{ log()?.totalCalories | number:'1.0-0' }}</div><div class="sl">Calories In</div></div>
      </div>
      <div class="card stat-card fade-up-1">
        <div class="si" [style.background]="remaining < 0 ? 'rgba(214,48,49,.1)' : 'rgba(0,144,212,.1)'">⚡</div>
        <div><div class="sv" [style.color]="remaining < 0 ? 'var(--danger)' : 'var(--accent2)'">{{ remaining | number:'1.0-0' }}</div><div class="sl">{{ remaining < 0 ? 'Over Goal' : 'Remaining' }}</div></div>
      </div>
      <div class="card stat-card fade-up-2">
        <div class="si" style="background:rgba(0,144,212,.1)">💧</div>
        <div><div class="sv" style="color:var(--accent2)">{{ water()?.totalMl | number:'1.0-0' }}</div><div class="sl">Water (ml)</div></div>
      </div>
      <div class="card stat-card fade-up-3">
        <div class="si" style="background:rgba(253,203,110,.15)">💪</div>
        <div><div class="sv" style="color:var(--warn)">{{ log()?.totalProtein | number:'1.0-0' }}g</div><div class="sl">Protein</div></div>
      </div>
    </div>

    <div class="dc">
      <div class="card fade-up-1">
        <div style="font-size:.8rem;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:16px">Today's Intake</div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:16px">
          <svg viewBox="0 0 200 200" width="200" height="200">
            <circle cx="100" cy="100" r="82" fill="none" stroke="var(--bg)" stroke-width="18"/>
            <circle cx="100" cy="100" r="82" fill="none" [attr.stroke]="calColor" stroke-width="18" stroke-linecap="round"
              [attr.stroke-dasharray]="515" [attr.stroke-dashoffset]="calDash" transform="rotate(-90 100 100)" style="transition:stroke-dashoffset .8s ease"/>
            <text x="100" y="92" text-anchor="middle" font-size="24" font-weight="800" fill="#0d1b2a" font-family="system-ui">{{ log()?.totalCalories | number:'1.0-0' }}</text>
            <text x="100" y="112" text-anchor="middle" font-size="11" fill="#8fa3b8">/ {{ goalCal | number }} kcal</text>
            <text x="100" y="130" text-anchor="middle" font-size="14" font-weight="700" [attr.fill]="calColor">{{ calPct }}%</text>
          </svg>
          <div style="display:flex;gap:14px">
            @for (r of miniRings; track r.label) {
              <div style="display:flex;flex-direction:column;align-items:center;gap:3px">
                <svg viewBox="0 0 60 60" width="58" height="58">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="var(--bg)" stroke-width="7"/>
                  <circle cx="30" cy="30" r="24" fill="none" [attr.stroke]="r.color" stroke-width="7" stroke-linecap="round"
                    [attr.stroke-dasharray]="150" [attr.stroke-dashoffset]="r.dash" transform="rotate(-90 30 30)" style="transition:stroke-dashoffset .8s ease"/>
                  <text x="30" y="34" text-anchor="middle" font-size="10" font-weight="700" [attr.fill]="r.color">{{ r.label }}</text>
                </svg>
                <span style="font-size:.72rem;font-weight:600;color:var(--muted)">{{ r.val | number:'1.0-0' }}g</span>
              </div>
            }
          </div>
          <div style="width:100%">
            <div style="height:8px;border-radius:4px;background:var(--bg);overflow:hidden;display:flex">
              <div [style.width.%]="protPct" style="background:var(--accent2);transition:width .8s"></div>
              <div [style.width.%]="carbPct" style="background:var(--warn);transition:width .8s"></div>
              <div [style.width.%]="fatPct" style="background:#a29bfe;transition:width .8s"></div>
            </div>
            <div style="display:flex;gap:12px;margin-top:6px;font-size:.73rem;font-weight:600;color:var(--muted)">
              <span style="color:var(--accent2)">● P {{ log()?.totalProtein | number:'1.0-0' }}g</span>
              <span style="color:var(--warn)">● C {{ log()?.totalCarbs | number:'1.0-0' }}g</span>
              <span style="color:#a29bfe">● F {{ log()?.totalFats | number:'1.0-0' }}g</span>
            </div>
          </div>
        </div>
      </div>

      <div class="meal-grid">
        @for (meal of meals; track meal.key) {
          <div class="card fade-up-2">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
              <div style="display:flex;align-items:center;gap:8px">
                <span style="font-size:1.2rem">{{ meal.icon }}</span>
                <div>
                  <div style="font-weight:700;font-size:.9rem">{{ meal.label }}</div>
                  <div style="font-size:.75rem;color:var(--muted)">{{ getMealCal(meal.key) | number:'1.0-0' }} kcal</div>
                </div>
              </div>
              <button class="btn btn-outline btn-sm" (click)="openModal(meal.key)">+ Add</button>
            </div>
            @for (item of getMealItems(meal.key); track item.logId) {
              <div class="fi">
                <div style="font-weight:600;font-size:.87rem;flex:1">{{ item.foodName }}</div>
                <div style="font-size:.75rem;color:var(--muted)">{{ item.portionSize }}{{ item.portionUnit==='Grams'?'g':' '+item.portionUnit }}</div>
                <div style="font-weight:700;font-size:.85rem;color:var(--accent)">{{ item.totalCalories | number:'1.0-0' }} kcal</div>
                <button (click)="delLog(item.logId)" style="background:none;border:none;cursor:pointer;color:var(--muted);padding:2px 6px;border-radius:4px;font-size:.9rem;transition:color .15s;&:hover{color:var(--danger)}">✕</button>
              </div>
            }
            @if (!getMealItems(meal.key).length) {
              <div style="text-align:center;color:var(--muted);font-size:.83rem;padding:8px">Nothing logged yet</div>
            }
          </div>
        }
      </div>
    </div>

    <div class="card fade-up-3">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div><strong>💧 Water Tracker</strong><div style="font-size:.82rem;color:var(--muted)">{{ water()?.totalMl | number:'1.0-0' }} / {{ water()?.goalMl | number:'1.0-0' }} ml · {{ water()?.percentage | number:'1.0-0' }}%</div></div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        @for (g of glasses; track $index) {
          <button (click)="addWater(250)" [style.opacity]="g?1:0.2" style="background:none;border:none;cursor:pointer;font-size:1.5rem;transition:all .2s;&:hover{transform:translateY(-2px)}">💧</button>
        }
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" (click)="addWater(200)">+200ml</button>
        <button class="btn btn-outline btn-sm" (click)="addWater(250)">+250ml</button>
        <button class="btn btn-outline btn-sm" (click)="addWater(500)">+500ml</button>
      </div>
    </div>

    @if (modalMeal()) {
      <div class="modal-bg" (click)="modalMeal.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:18px 20px 0">
            <h3 style="font-size:1rem">Add to {{ modalMeal() }}</h3>
            <button class="btn btn-ghost btn-sm" (click)="modalMeal.set(null)">✕</button>
          </div>
          <div style="padding:20px">
            @if (!selFood()) {
              <div style="position:relative">
                <input class="form-control" placeholder="🔍 Search food..." [(ngModel)]="sq" (ngModelChange)="search($event)" />
                @if (sres().length) {
                  <div class="sdrop">
                    @for (f of sres(); track f.foodId) {
                      <button (click)="pick(f)" style="display:block;width:100%;padding:11px 14px;background:none;border:none;text-align:left;cursor:pointer;border-bottom:1px solid var(--border);transition:background .15s;&:hover{background:var(--bg)}">
                        <div style="font-weight:600;font-size:.9rem">{{ f.name }}</div>
                        <div style="font-size:.78rem;color:var(--muted)">{{ f.category }} · {{ f.caloriesPer100g | number:'1.0-0' }} kcal/100g</div>
                      </button>
                    }
                  </div>
                }
              </div>
            } @else {
              <div style="background:var(--bg);border-radius:10px;padding:14px;margin-bottom:14px">
                <div style="font-weight:700;margin-bottom:12px">{{ selFood().name }}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                  <div class="form-group"><label class="form-label">Amount</label>
                    <input type="number" class="form-control" [(ngModel)]="portion" (ngModelChange)="calcPrev()" min="1"/></div>
                  <div class="form-group"><label class="form-label">Unit</label>
                    <select class="form-control" [(ngModel)]="unit" (ngModelChange)="calcPrev()">
                      <option>Grams</option><option>Unit</option><option>Plate</option><option>Cup</option>
                    </select></div>
                </div>
                <div style="background:var(--surface);padding:12px;border-radius:8px;text-align:center">
                  <div style="font-family:system-ui;font-size:1.5rem;font-weight:800;color:var(--accent)">{{ pCal | number:'1.0-0' }} kcal</div>
                  <div style="display:flex;justify-content:center;gap:14px;font-size:.82rem;font-weight:700;margin-top:4px">
                    <span style="color:var(--accent2)">P {{ pP | number:'1.0-1' }}g</span>
                    <span style="color:var(--warn)">C {{ pC | number:'1.0-1' }}g</span>
                    <span style="color:#a29bfe">F {{ pF | number:'1.0-1' }}g</span>
                  </div>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between">
                <button class="btn btn-ghost btn-sm" (click)="selFood.set(null)">← Back</button>
                <button class="btn btn-primary" (click)="submitLog()" [disabled]="saving()">{{ saving()?'Logging...':'Log Food' }}</button>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  log = signal<any>(null);
  water = signal<any>(null);
  modalMeal = signal<string|null>(null);
  selFood = signal<any>(null);
  sres = signal<any[]>([]);
  saving = signal(false);
  sq = ''; portion = 100; unit = 'Grams';
  pCal = 0; pP = 0; pC = 0; pF = 0;
  glasses: boolean[] = Array(8).fill(false);
  private st: any;

  get userName() { return JSON.parse(localStorage.getItem('user') ?? '{}')?.name?.split(' ')[0] ?? ''; }
  get goalCal() { return JSON.parse(localStorage.getItem('user') ?? '{}')?.dailyCalorieGoal ?? 2000; }
  get today() { return new Date().toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long' }); }
  get greeting() { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }
  get remaining() { return this.goalCal - (this.log()?.totalCalories ?? 0); }
  get calPct() { return Math.min(150, Math.round((this.log()?.totalCalories ?? 0) / this.goalCal * 100)); }
  get calColor() { return this.calPct > 100 ? 'var(--danger)' : this.calPct > 85 ? 'var(--warn)' : 'var(--accent)'; }
  get calDash() { return 515 * (1 - Math.min(1, this.calPct / 100)); }
  get macT() { return (this.log()?.totalProtein ?? 0) + (this.log()?.totalCarbs ?? 0) + (this.log()?.totalFats ?? 0) || 1; }
  get protPct() { return (this.log()?.totalProtein ?? 0) / this.macT * 100; }
  get carbPct() { return (this.log()?.totalCarbs ?? 0) / this.macT * 100; }
  get fatPct() { return (this.log()?.totalFats ?? 0) / this.macT * 100; }
  get miniRings() {
    return [
      { label:'P', color:'var(--accent2)', val: this.log()?.totalProtein ?? 0, dash: 150*(1-Math.min(1,(this.log()?.totalProtein??0)/50)) },
      { label:'C', color:'var(--warn)', val: this.log()?.totalCarbs ?? 0, dash: 150*(1-Math.min(1,(this.log()?.totalCarbs??0)/250)) },
      { label:'F', color:'#a29bfe', val: this.log()?.totalFats ?? 0, dash: 150*(1-Math.min(1,(this.log()?.totalFats??0)/70)) }
    ];
  }
  meals = [{ key:'breakfast', label:'Breakfast', icon:'🌅' },{ key:'lunch', label:'Lunch', icon:'☀️' },{ key:'snacks', label:'Snacks', icon:'🍎' },{ key:'dinner', label:'Dinner', icon:'🌙' }];

  constructor(private http: HttpClient) {}
  ngOnInit() { this.load(); }

  load() {
    this.http.get<any>(`${API}/food-log/today`, { headers: hdrs() }).pipe(map((r:any)=>r.data)).subscribe((d:any)=>this.log.set(d));
    this.http.get<any>(`${API}/water-log/today`, { headers: hdrs() }).pipe(map((r:any)=>r.data)).subscribe((w:any)=>{
      this.water.set(w);
      const f = Math.floor(w.totalMl/250);
      this.glasses = Array(8).fill(false).map((_:any,i:number)=>i<f);
    });
  }

  getMealItems(k: string): any[] { return (this.log() as any)?.[k]?.items ?? []; }
  getMealCal(k: string): number { return (this.log() as any)?.[k]?.subtotalCalories ?? 0; }

  openModal(m: string) { this.modalMeal.set(m); this.selFood.set(null); this.sq=''; this.sres.set([]); this.portion=100; this.unit='Grams'; }

  search(q: string) {
    clearTimeout(this.st);
    if (q.length < 2) { this.sres.set([]); return; }
    this.st = setTimeout(() => {
      this.http.get<any>(`${API}/food/search?q=${q}&limit=10`, { headers: hdrs() }).pipe(map((r:any)=>r.data)).subscribe((r:any)=>this.sres.set(r));
    }, 300);
  }

  pick(f: any) { this.selFood.set(f); this.sres.set([]); this.calcPrev(); }

  calcPrev() {
    const f = this.selFood(); if (!f) return;
    const m = this.unit==='Grams'?this.portion/100:this.unit==='Unit'?1:this.unit==='Plate'?2.5:2.4;
    this.pCal=f.caloriesPer100g*m; this.pP=f.proteinPer100g*m; this.pC=f.carbsPer100g*m; this.pF=f.fatsPer100g*m;
  }

  submitLog() {
    const f = this.selFood(); if (!f) return;
    this.saving.set(true);
    const mealType = this.modalMeal()!.charAt(0).toUpperCase() + this.modalMeal()!.slice(1);
    this.http.post<any>(`${API}/food-log`, { foodItemId:f.foodId, mealType, portionSize:this.portion, portionUnit:this.unit }, { headers:hdrs() })
      .subscribe({ next:()=>{ this.saving.set(false); this.modalMeal.set(null); this.load(); }, error:()=>this.saving.set(false) });
  }

  delLog(id: number) { this.http.delete<any>(`${API}/food-log/${id}`, { headers:hdrs() }).subscribe(()=>this.load()); }

  addWater(ml: number) {
    this.http.post<any>(`${API}/water-log`, { amountMl:ml }, { headers:hdrs() }).subscribe(()=>{
      this.http.get<any>(`${API}/water-log/today`, { headers:hdrs() }).pipe(map((r:any)=>r.data)).subscribe((w:any)=>{
        this.water.set(w); const f=Math.floor(w.totalMl/250); this.glasses=Array(8).fill(false).map((_:any,i:number)=>i<f);
      });
    });
  }
}
