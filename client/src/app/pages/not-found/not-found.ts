import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** 404 - הכתובת לא קיימת */
@Component({
  imports: [RouterLink],
  selector: 'app-not-found',
  styleUrl: './not-found.css',
  templateUrl: './not-found.html',
})
export class NotFound {}
