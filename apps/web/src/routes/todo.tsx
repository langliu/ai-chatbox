import { useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createDb, schema, type D1DatabaseBinding } from '@workspace/db'
import { Button } from '@workspace/ui/components/button'
import { Input } from '@workspace/ui/components/input'
import { desc, eq } from 'drizzle-orm'
import { Plus, Trash2 } from 'lucide-react'

const getD1 = () => {
  const request = getRequest() as Request & {
    runtime?: {
      cloudflare?: {
        env?: {
          DB?: D1DatabaseBinding
        }
      }
    }
  }
  const d1 = request.runtime?.cloudflare?.env?.DB

  if (!d1) {
    throw new Error('Cloudflare D1 绑定 `DB` 不可用')
  }

  return d1
}

const listTodos = createServerFn({ method: 'GET' }).handler(async () => {
  const db = createDb(getD1())

  return db.select().from(schema.todos).orderBy(desc(schema.todos.createdAt))
})

const createTodo = createServerFn({ method: 'POST' })
  .inputValidator((data: { title: string }) => {
    const title = data.title.trim()

    if (!title) {
      throw new Error('待办标题为必填项')
    }

    return { title }
  })
  .handler(async ({ data }) => {
    const db = createDb(getD1())

    await db.insert(schema.todos).values({
      title: data.title,
      createdAt: Date.now(),
    })
  })

const deleteTodo = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number }) => {
    if (!Number.isInteger(data.id) || data.id < 1) {
      throw new Error('待办 ID 无效')
    }

    return data
  })
  .handler(async ({ data }) => {
    const db = createDb(getD1())

    await db.delete(schema.todos).where(eq(schema.todos.id, data.id))
  })

export const Route = createFileRoute('/todo')({
  loader: () => listTodos(),
  component: TodoPage,
})

function TodoPage() {
  const todos = Route.useLoaderData()
  const router = useRouter()
  const createTodoFn = useServerFn(createTodo)
  const deleteTodoFn = useServerFn(deleteTodo)
  const [title, setTitle] = useState('')
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <main className='min-h-svh bg-neutral-50 px-4 py-8 text-neutral-950 sm:px-6 lg:px-8'>
      <div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
        <header className='flex flex-col gap-2'>
          <p className='text-sm font-medium text-neutral-500'>D1 本地数据库</p>
          <h1 className='text-3xl font-semibold tracking-normal'>待办列表</h1>
        </header>

        <form
          className='flex gap-2'
          onSubmit={async (event) => {
            event.preventDefault()
            setError(null)
            setIsCreating(true)

            try {
              await createTodoFn({ data: { title } })
              setTitle('')
              await router.invalidate()
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : '创建待办失败')
            } finally {
              setIsCreating(false)
            }
          }}
        >
          <Input
            aria-label='待办标题'
            className='h-10 min-w-0 flex-1 rounded-md border border-neutral-300 bg-white text-sm'
            maxLength={120}
            name='title'
            placeholder='添加待办'
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button className='h-10 gap-2' disabled={isCreating} type='submit'>
            <Plus className='size-4' />
            添加
          </Button>
        </form>

        {error ? <p className='text-sm text-red-600'>{error}</p> : null}

        <section className='overflow-hidden rounded-lg border border-neutral-200 bg-white'>
          {todos.length > 0 ? (
            <ul className='divide-y divide-neutral-200'>
              {todos.map((todo) => (
                <li
                  className='flex items-center justify-between gap-4 px-4 py-3'
                  key={todo.id}
                >
                  <div className='min-w-0'>
                    <p className='truncate text-sm font-medium'>{todo.title}</p>
                    <p className='mt-1 text-xs text-neutral-500'>
                      {new Intl.DateTimeFormat('zh-CN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(todo.createdAt)}
                    </p>
                  </div>
                  <Button
                    aria-label={`删除 ${todo.title}`}
                    className='size-9 shrink-0'
                    disabled={pendingId === todo.id}
                    size='icon'
                    type='button'
                    variant='ghost'
                    onClick={async () => {
                      setError(null)
                      setPendingId(todo.id)

                      try {
                        await deleteTodoFn({ data: { id: todo.id } })
                        await router.invalidate()
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : '删除待办失败',
                        )
                      } finally {
                        setPendingId(null)
                      }
                    }}
                  >
                    <Trash2 className='size-4' />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className='px-4 py-8 text-center text-sm text-neutral-500'>
              暂无待办
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
