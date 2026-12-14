import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** 403 - המשתמש מחובר, אבל לתפקיד שלו אין הרשאה */
@Component({
  imports: [RouterLink],
  selector: 'app-forbidden',
  styleUrl: './forbidden.css',
  templateUrl: './forbidden.html',
})
export class Forbidden {}
