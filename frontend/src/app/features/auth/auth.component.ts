import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styles: [`
    .shell{display:flex;min-height:100vh}
    .left{flex:1;background:linear-gradient(135deg,#0d1b2a,#1e3a54);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:20px;padding:40px}
    .left h2{color:#fff;font-family:'Plus Jakarta Sans',system-ui;font-size:1.6rem;text-align:center}
    .left p{color:rgba(255,255,255,.55);max-width:300px;text-align:center;line-height:1.6;font-size:.9rem}
    .pills{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
    .pill{background:rgba(255,255,255,.08);color:rgba(255,255,255,.8);padding:6px 14px;border-radius:100px;font-size:.8rem;font-weight:600}
    .right{width:460px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:40px}
    .card{width:100%;max-width:400px}
    .logo{font-size:1.1rem;font-weight:800;font-family:'Plus Jakarta Sans',system-ui;margin-bottom:24px;span{color:#00b894}}
    .tabs{display:flex;background:#f0f4f8;border-radius:10px;padding:4px;margin-bottom:20px;position:relative}
    .tab{flex:1;padding:9px;border:none;background:none;font-family:'DM Sans',sans-serif;font-weight:600;font-size:.9rem;cursor:pointer;border-radius:7px;color:#8fa3b8;transition:color .2s;position:relative;z-index:1;&.active{color:#0d1b2a}}
    .tab-ind{position:absolute;top:4px;left:4px;width:calc(50% - 4px);height:calc(100% - 8px);background:#fff;border-radius:7px;box-shadow:0 1px 3px rgba(13,27,42,.08);transition:transform .3s cubic-bezier(.4,0,.2,1);&.r{transform:translateX(100%)}}
    .err{background:rgba(214,48,49,.08);color:#d63031;padding:10px 14px;border-radius:8px;font-size:.87rem;font-weight:600;margin-bottom:14px}
    .row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .demo{margin-top:14px;background:#f0f4f8;padding:10px 12px;border-radius:8px;font-size:.76rem;color:#8fa3b8;text-align:center;line-height:1.7}
    @media(max-width:800px){.left{display:none}.right{width:100%}}
  `],
  template: `
    <div class="shell">
      <div class="left">
        <div style="font-size:4rem">🥗</div>
        <h2>Smart Nutrition Tracking</h2>
        <p>Track calories, macros, water and weight. Get AI-powered insights from our Python ML engine.</p>
        <div class="pills">
          <span class="pill">🔥 Calorie Tracking</span>
          <span class="pill">💧 Water Goals</span>
          <span class="pill">🤖 Python ML/AI</span>
          <span class="pill">📊 Analytics</span>
          <span class="pill">⚡ Real-time SignalR</span>
        </div>
      </div>
      <div class="right">
        <div class="card">
          <div class="logo">🥗 <span>NutriTrack Pro</span></div>
          <div class="tabs">
            <button class="tab" [class.active]="tab()==='login'" (click)="tab.set('login')">Login</button>
            <button class="tab" [class.active]="tab()==='register'" (click)="tab.set('register')">Register</button>
            <div class="tab-ind" [class.r]="tab()==='register'"></div>
          </div>
          @if (err()) { <div class="err">⚠️ {{ err() }}</div> }

          @if (tab() === 'login') {
            <div class="form-group"><label class="form-label">Email</label>
              <input class="form-control" type="email" [(ngModel)]="email" placeholder="you@example.com" /></div>
            <div class="form-group"><label class="form-label">Password</label>
              <input class="form-control" type="password" [(ngModel)]="password" placeholder="Your password" (keyup.enter)="login()" /></div>
            <button class="btn btn-primary btn-full" (click)="login()" [disabled]="loading()">
              {{ loading() ? 'Logging in...' : '🚀 Login' }}
            </button>
            <div class="demo"><strong>Demo credentials:</strong><br>admin&#64;nutritrack.com / password<br>demo&#64;nutritrack.com / password</div>
          }

          @if (tab() === 'register') {
            <div class="form-group"><label class="form-label">Full Name</label>
              <input class="form-control" [(ngModel)]="reg.name" placeholder="Your name" /></div>
            <div class="form-group"><label class="form-label">Email</label>
              <input class="form-control" type="email" [(ngModel)]="reg.email" placeholder="you@example.com" /></div>
            <div class="form-group"><label class="form-label">Password</label>
              <input class="form-control" type="password" [(ngModel)]="reg.password" placeholder="Min 6 chars" /></div>
            <div class="row2">
              <div class="form-group"><label class="form-label">Calorie Goal</label>
                <input class="form-control" type="number" [(ngModel)]="reg.dailyCalorieGoal" /></div>
              <div class="form-group"><label class="form-label">Goal Type</label>
                <select class="form-control" [(ngModel)]="reg.goalType">
                  <option value="WeightLoss">Weight Loss</option>
                  <option value="WeightGain">Weight Gain</option>
                  <option value="Maintain">Maintain</option>
                </select></div>
            </div>
            <button class="btn btn-primary btn-full" (click)="register()" [disabled]="loading()">
              {{ loading() ? 'Creating...' : '✨ Create Account' }}
            </button>
          }
        </div>
      </div>
    </div>
  `
})
export class AuthComponent {
  tab = signal<'login'|'register'>('login');
  loading = signal(false);
  err = signal('');
  email = ''; password = '';
  reg = { name: '', email: '', password: '', dailyCalorieGoal: 2000, goalType: 'WeightLoss' };

  constructor(private auth: AuthService, private router: Router) {}

  login() {
    this.loading.set(true); this.err.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: () => { this.err.set('Invalid credentials'); this.loading.set(false); }
    });
  }

  register() {
    this.loading.set(true); this.err.set('');
    this.auth.register(this.reg).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (e: any) => { this.err.set(e?.error?.errors?.[0] ?? 'Registration failed'); this.loading.set(false); }
    });
  }
}
