import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { map, tap } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { ApiResponse, AuthResponse } from '../models/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly BASE = 'https://localhost:7001/api/auth';
  currentUser = signal<AuthResponse | null>(this.load());

  constructor(private http: HttpClient, private router: Router) {}

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<ApiResponse<AuthResponse>>(`${this.BASE}/login`, { email, password })
      .pipe(map(r => r.data), tap(u => this.save(u)));
  }

  register(body: any): Observable<AuthResponse> {
    return this.http.post<ApiResponse<AuthResponse>>(`${this.BASE}/register`, body)
      .pipe(map(r => r.data), tap(u => this.save(u)));
  }

  logout() {
    localStorage.clear();
    this.currentUser.set(null);
    this.router.navigate(['/auth']);
  }

  getToken() { return localStorage.getItem('token'); }
  isLoggedIn() { return !!this.getToken(); }

  private save(u: AuthResponse) {
    localStorage.setItem('token', u.token);
    localStorage.setItem('user', JSON.stringify(u));
    this.currentUser.set(u);
  }
  private load(): AuthResponse | null {
    const s = localStorage.getItem('user');
    return s ? JSON.parse(s) : null;
  }
}
