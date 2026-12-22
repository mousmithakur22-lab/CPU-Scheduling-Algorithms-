# CPU Scheduling Simulator

Interactive operating systems simulator for FCFS, SJF (with optional preemptive SRTF), Round Robin, and Priority Scheduling, with live visualizations of the FIFO Queue, Min-Heap Priority Queue tree, and PCB Linked List.

## Run Locally

```bash
npm install
npm run dev
```

## Deploy on Render (Static Site)

1. Push this project to a GitHub repository.
2. In [Render](https://render.com), click **New + → Static Site** and connect your repository.
3. Use these settings (also pre-configured in `render.yaml`):
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Publish Directory:** `dist`
   - **Environment Variable:** `NODE_VERSION` = `22`
4. Add a Rewrite rule under **Redirects/Rewrites**:
   - **Source:** `/*`
   - **Destination:** `/index.html`
   - **Action:** `Rewrite`
5. Click **Create Static Site**.

No API keys or backend database are required.
