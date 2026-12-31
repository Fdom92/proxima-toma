import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'pt-app',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main>
    <h1>Próxima toma</h1>
    <p>En construcción.</p>
  </main>`,
})
export class App {}
