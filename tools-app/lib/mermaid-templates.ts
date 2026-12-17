export const MERMAID_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'Flowchart',
    code: `flowchart TD
    A[Push to main] --> B{Tests pass?}
    B -->|Yes| C[Build bundle]
    B -->|No| D[Notify author]
    C --> E[(Artifact store)]
    E --> F([Deploy])
    D --> A`,
  },
  {
    name: 'Sequence',
    code: `sequenceDiagram
    actor User
    participant App
    participant API
    participant DB
    User->>App: Sign in
    App->>API: POST /session
    API->>DB: Find user
    DB-->>API: User row
    alt Valid password
        API-->>App: 200 + token
        App-->>User: Dashboard
    else Invalid
        API-->>App: 401
        App-->>User: Try again
    end`,
  },
  {
    name: 'Class',
    code: `classDiagram
    class Shape {
        <<interface>>
        +area() float
    }
    class Circle {
        -float radius
        +area() float
    }
    class Rectangle {
        -float width
        -float height
        +area() float
    }
    Shape <|.. Circle
    Shape <|.. Rectangle`,
  },
  {
    name: 'State',
    code: `stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: fetch
    Loading --> Ready: success
    Loading --> Failed: error
    Failed --> Loading: retry
    Ready --> [*]`,
  },
  {
    name: 'Entity relationship',
    code: `erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ LINE_ITEM : contains
    PRODUCT ||--o{ LINE_ITEM : "appears in"
    CUSTOMER {
        uuid id PK
        string email
    }
    ORDER {
        uuid id PK
        uuid customer_id FK
        date created_at
    }`,
  },
  {
    name: 'Gantt',
    code: `gantt
    title Release plan
    dateFormat YYYY-MM-DD
    section Build
    Design        :done, design, 2026-01-05, 5d
    Implementation :active, impl, after design, 10d
    section Ship
    QA            :qa, after impl, 4d
    Launch        :milestone, after qa, 0d`,
  },
  {
    name: 'Git graph',
    code: `gitGraph
    commit
    branch feature
    checkout feature
    commit
    commit
    checkout main
    commit
    merge feature tag: "v1.0"
    commit`,
  },
  {
    name: 'Mind map',
    code: `mindmap
  root((Web app))
    Frontend
      Components
      Routing
    Backend
      API
      Jobs
    Operations
      Deploys
      Monitoring`,
  },
  {
    name: 'Timeline',
    code: `timeline
    title Web milestones
    1991 : First website
    1995 : JavaScript
    2008 : Chrome : HTML5 draft
    2017 : WebAssembly`,
  },
  {
    name: 'Pie',
    code: `pie showData
    title Response time (ms)
    "Database" : 300
    "Network" : 150
    "Processing" : 50`,
  },
];
