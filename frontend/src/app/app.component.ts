import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .sidebar { width: 230px; flex-shrink: 0; background: #0d1b2a; display: flex; flex-direction: column; padding: 16px 12px; position: fixed; top: 0; bottom: 0; left: 0; overflow-y: auto; }
    main { flex: 1; margin-left: 230px; padding: 24px; background: #f0f4f8; min-height: 100vh; }
    .logo { color: #fff; font-family: system-ui; font-weight: 800; font-size: 1.1rem; padding: 8px 4px 16px; border-bottom: 1px solid rgba(255,255,255,.08); margin-bottom: 12px; }
    .logo span { color: #00b894; }
    .avatar-wrap { display: flex; align-items: center; gap: 10px; padding: 10px 8px; background: rgba(255,255,255,.04); border-radius: 10px; margin-bottom: 14px; }
    .avatar { width: 34px; height: 34px; border-radius: 9px; background: linear-gradient(135deg,#00b894,#0090d4); color: #fff; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .uname { color: #fff; font-weight: 600; font-size: .85rem; }
    .urole { color: #00b894; font-size: .7rem; font-weight: 700; text-transform: uppercase; }
    nav { flex: 1; display: flex; flex-direction: column; gap: 2px; }
    nav a { display: flex; align-items: center; gap: 9px; padding: 9px 11px; border-radius: 8px; text-decoration: none; color: rgba(255,255,255,.5); font-size: .87rem; font-weight: 500; transition: all .18s;
      &:hover { background: rgba(255,255,255,.06); color: rgba(255,255,255,.85); }
      &.active { background: rgba(0,184,148,.15); color: #00b894; }
    }
    .footer { border-top: 1px solid rgba(255,255,255,.06); padding-top: 10px; margin-top: 10px; }
    .logout { background: none; border: none; color: rgba(255,255,255,.4); padding: 9px 11px; border-radius: 8px; cursor: pointer; width: 100%; text-align: left; font-size: .87rem; font-family: system-ui; transition: all .18s;
      &:hover { background: rgba(214,48,49,.1); color: #ff7675; }
    }
    @media(max-width:768px){ .sidebar{display:none} main{margin-left:0} }
  `],
  template: `
    @if (auth.isLoggedIn()) {
      <div class="shell">
        <aside class="sidebar">
          <div class="logo">🥗 <span>NutriTrack</span> Pro</div>
          <div class="avatar-wrap">
            <div class="avatar">{{ auth.currentUser()?.name?.charAt(0) }}</div>
            <div>
              <div class="uname">{{ auth.currentUser()?.name }}</div>
              <div class="urole">{{ auth.currentUser()?.role }}</div>
            </div>
          </div>
          <nav>
            <a routerLink="/dashboard" routerLinkActive="active">⚡ Dashboard</a>
            <a routerLink="/food-log" routerLinkActive="active">🍽️ Log Food</a>
            <a routerLink="/water" routerLinkActive="active">💧 Water</a>
            <a routerLink="/weight" routerLinkActive="active">⚖️ Weight</a>
            <a routerLink="/analytics" routerLinkActive="active">📊 Analytics</a>
            <a routerLink="/ml-insights" routerLinkActive="active">🤖 AI Insights</a>
            @if (['Dietitian','Admin'].includes(auth.currentUser()?.role ?? '')) {
              <a routerLink="/dietitian" routerLinkActive="active">👨‍⚕️ Dietitian</a>
            }
            @if (auth.currentUser()?.role === 'Admin') {
              <a routerLink="/admin" routerLinkActive="active">🛡️ Admin</a>
            }
          </nav>
          <div class="footer">
            <button class="logout" (click)="auth.logout()">🚪 Logout</button>
          </div>
        </aside>
        <main><router-outlet /></main>
      </div>
    } @else {
      <router-outlet />
    }
  `
})
export class AppComponent {
  constructor(public auth: AuthService) {}
}
