import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** 403 - logged in, but the role is not allowed */
@Component({
  imports: [RouterLink],
  selector: 'app-forbidden',
  styleUrl: './forbidden.css',
  templateUrl: './forbidden.html',
})
export class Forbidden {}
